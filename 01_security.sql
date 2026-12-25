-- =====================================================================
-- Ilma Quran Quiz - 01_security.sql   (run in Supabase SQL Editor)
-- Anonymous users: can read ONLY `categories`. Everything else goes through
-- SECURITY DEFINER functions, so correct_option never reaches the browser early.
-- =====================================================================

-- 0) Small column fixes so answers can be pre-created and skipped answers saved as NULL
alter table public.attempt_answers alter column is_correct drop not null;
alter table public.attempt_answers alter column selected_option drop not null;
create unique index if not exists attempt_answers_attempt_question_uq
  on public.attempt_answers (attempt_id, question_id);

-- 1) Row Level Security on every table
alter table public.categories      enable row level security;
alter table public.courses         enable row level security;
alter table public.questions       enable row level security;
alter table public.attempts        enable row level security;
alter table public.attempt_answers enable row level security;

-- Remove any old/demo policies (so nothing leaves questions readable)
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public'
             and tablename in ('categories','courses','questions','attempts','attempt_answers')
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Table privileges for anon: only categories (SELECT)
revoke all on table public.courses, public.questions, public.attempts, public.attempt_answers from anon;
revoke all on table public.categories from anon;
grant select on table public.categories to anon;
create policy "anon can read categories" on public.categories for select to anon using (true);
-- (No policies on the other tables = anon gets nothing. Admin policies come later.)

-- 2) count_questions: active questions per difficulty for the setup screen
create or replace function public.count_questions(p_category_id integer)
returns table (difficulty text, question_count bigint)
language sql security definer set search_path = public as $$
  select lower(q.difficulty) as difficulty, count(*)::bigint as question_count
  from public.questions q
  where q.active = true
    and q.category_id = p_category_id
    -- and q.is_test = false   -- uncomment if is_test rows must be hidden from students
  group by lower(q.difficulty);
$$;

-- 3) start_quiz: creates the attempt, picks random active questions, returns them WITHOUT the answer
create or replace function public.start_quiz(
  p_student_name text, p_state text, p_age integer, p_course text,
  p_category_id integer, p_difficulty text, p_question_count integer,
  p_device_id text default null)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_diff    text := lower(trim(coalesce(p_difficulty, '')));
  v_secs    integer;
  v_attempt uuid := gen_random_uuid();
  v_ids     bigint[];
begin
  if coalesce(trim(p_student_name), '') = '' or coalesce(trim(p_state), '') = '' or coalesce(trim(p_course), '') = '' then
    raise exception 'Missing student details';
  end if;
  if p_age is null or p_age < 5 or p_age > 80 then raise exception 'Invalid age'; end if;
  v_secs := case v_diff when 'basic' then 60 when 'intermediate' then 40 when 'advanced' then 30 else null end;
  if v_secs is null then raise exception 'Invalid level'; end if;
  if p_question_count is null or p_question_count not in (5,10,15,20) then raise exception 'Invalid question count'; end if;
  if not exists (select 1 from public.categories c where c.id = p_category_id) then raise exception 'Invalid category'; end if;

  select array_agg(s.id order by s.rn) into v_ids
  from (
    select q.id, row_number() over (order by random()) as rn
    from public.questions q
    where q.active = true
      and q.category_id = p_category_id
      and lower(q.difficulty) = v_diff
      -- and q.is_test = false
  ) s
  where s.rn <= p_question_count;

  if v_ids is null or array_length(v_ids, 1) < p_question_count then
    raise exception 'Not enough questions for this selection';
  end if;

  insert into public.attempts
    (id, device_id, student_name, state, age, course, category_id, difficulty, total_questions,
     correct_count, score, total_marks, percentage, status, started_at, time_per_q, current_pos, bank_seconds, question_started_at)
  values
    (v_attempt, p_device_id, trim(p_student_name), trim(p_state), p_age, trim(p_course), p_category_id, v_diff, p_question_count,
     0, 0, p_question_count * 10, 0, 'in_progress', now(), v_secs, 0, 0, now());

  -- pre-create answer rows (keeps the question order in `pos`, 1-based)
  insert into public.attempt_answers (attempt_id, question_id, pos)
  select v_attempt, t.qid, t.ord::integer
  from unnest(v_ids) with ordinality as t(qid, ord);

  return (
    select json_build_object(
      'attempt_id', v_attempt,
      'time_per_q', v_secs,
      'total_questions', p_question_count,
      'questions', json_agg(
        json_build_object(
          'id', q.id,
          'pos', t.ord,
          'question_text', q.question_text,
          'options', (
            select json_agg(json_build_object('key', o.k, 'text', o.t) order by random())
            from (values ('A', q.option_a), ('B', q.option_b), ('C', q.option_c), ('D', q.option_d)) as o(k, t)
            where o.t is not null and trim(o.t) <> ''
          )
        ) order by t.ord)
    )
    from unnest(v_ids) with ordinality as t(qid, ord)
    join public.questions q on q.id = t.qid
  );
end;
$$;

-- 4) submit_answer: checks on the server, saves, returns the result (only now is the answer revealed)
create or replace function public.submit_answer(
  p_attempt_id uuid, p_question_id bigint, p_selected_option text, p_time_taken integer default 0)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_ans public.attempt_answers%rowtype;
  v_q   public.questions%rowtype;
  v_sel text := nullif(upper(trim(coalesce(p_selected_option, ''))), '');
  v_ok  boolean;
begin
  if not exists (select 1 from public.attempts a where a.id = p_attempt_id and a.status = 'in_progress') then
    raise exception 'Quiz is not active';
  end if;

  select * into v_ans from public.attempt_answers
   where attempt_id = p_attempt_id and question_id = p_question_id for update;
  if not found then raise exception 'Question is not part of this quiz'; end if;

  select * into v_q from public.questions where id = p_question_id;

  if v_ans.is_correct is null then            -- not answered yet
    if v_sel is not null and v_sel not in ('A','B','C','D') then v_sel := null; end if;
    v_ok := (v_sel is not null and v_sel = upper(trim(v_q.correct_option)));
    update public.attempt_answers
       set selected_option = v_sel, is_correct = v_ok, time_taken = greatest(coalesce(p_time_taken, 0), 0)
     where id = v_ans.id;
    update public.attempts set current_pos = greatest(coalesce(current_pos, 0), v_ans.pos)
     where id = p_attempt_id;
  else                                         -- already answered: answers are locked, return the saved result
    v_ok  := v_ans.is_correct;
    v_sel := v_ans.selected_option;
  end if;

  return json_build_object(
    'is_correct', v_ok,
    'selected_option', v_sel,
    'correct_option', upper(trim(v_q.correct_option)),
    'explanation', v_q.explanation);
end;
$$;

-- 5) finish_quiz: calculates score, saves it, returns summary + full review
create or replace function public.finish_quiz(p_attempt_id uuid)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_att     public.attempts%rowtype;
  v_correct integer;
  v_total   integer;
  v_score   integer;
  v_marks   integer;
  v_pct     numeric;
begin
  select * into v_att from public.attempts where id = p_attempt_id for update;
  if not found then raise exception 'Attempt not found'; end if;

  -- anything not answered counts as wrong
  update public.attempt_answers set is_correct = false
   where attempt_id = p_attempt_id and is_correct is null;

  select count(*) filter (where is_correct) into v_correct
    from public.attempt_answers where attempt_id = p_attempt_id;

  v_total := v_att.total_questions;
  v_score := v_correct * 10;
  v_marks := v_total * 10;
  v_pct   := case when v_marks > 0 then round(v_score * 100.0 / v_marks, 2) else 0 end;

  update public.attempts
     set correct_count = v_correct, score = v_score, total_marks = v_marks, percentage = v_pct,
         status = 'completed', finished_at = coalesce(finished_at, now())
   where id = p_attempt_id;

  return json_build_object(
    'attempt_id', p_attempt_id,
    'total_questions', v_total,
    'correct_count', v_correct,
    'wrong_count', v_total - v_correct,
    'score', v_score,
    'total_marks', v_marks,
    'percentage', v_pct,
    'review', coalesce((
      select json_agg(json_build_object(
        'pos', aa.pos,
        'question_id', q.id,
        'question_text', q.question_text,
        'selected_option', aa.selected_option,
        'selected_text', case aa.selected_option when 'A' then q.option_a when 'B' then q.option_b when 'C' then q.option_c when 'D' then q.option_d end,
        'correct_option', upper(trim(q.correct_option)),
        'correct_text', case upper(trim(q.correct_option)) when 'A' then q.option_a when 'B' then q.option_b when 'C' then q.option_c when 'D' then q.option_d end,
        'is_correct', coalesce(aa.is_correct, false),
        'explanation', q.explanation) order by aa.pos)
      from public.attempt_answers aa
      join public.questions q on q.id = aa.question_id
      where aa.attempt_id = p_attempt_id
    ), '[]'::json));
end;
$$;

-- 6) Only these four functions are callable by the browser (anon key)
revoke all on function public.count_questions(integer) from public;
revoke all on function public.start_quiz(text,text,integer,text,integer,text,integer,text) from public;
revoke all on function public.submit_answer(uuid,bigint,text,integer) from public;
revoke all on function public.finish_quiz(uuid) from public;
grant execute on function public.count_questions(integer) to anon, authenticated;
grant execute on function public.start_quiz(text,text,integer,text,integer,text,integer,text) to anon, authenticated;
grant execute on function public.submit_answer(uuid,bigint,text,integer) to anon, authenticated;
grant execute on function public.finish_quiz(uuid) to anon, authenticated;