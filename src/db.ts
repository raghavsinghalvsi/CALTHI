import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://ifeglzxsoyitfoulljdo.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VQPRRDmaolAyFLbuxkN5wg_cMzzq5qS';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export interface SqlTaskRow {
  id?: string;
  user_code: string;
  work_date: string;
  deadline: string | null;
  name: string;
  done: boolean;
  mins: number;
  rem_sec: number;
  notes: string;
}

export async function fetchTasksByDate(userCode: string, workDate: string): Promise<SqlTaskRow[]> {
  const { data, error } = await supabase
    .from('calthi_tasks')
    .select('*')
    .eq('user_code', userCode)
    .eq('work_date', workDate)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as SqlTaskRow[];
}

export async function insertSqlTask(row: SqlTaskRow): Promise<SqlTaskRow> {
  const { data, error } = await supabase
    .from('calthi_tasks')
    .insert(row)
    .select()
    .single();

  if (error) throw error;
  return data as SqlTaskRow;
}

export async function shiftTasksInSql(
  userCode: string,
  fromDate: string,
  toDate: string
): Promise<void> {
  const { error } = await supabase
    .from('calthi_tasks')
    .update({ work_date: toDate })
    .eq('user_code', userCode)
    .eq('work_date', fromDate)
    .eq('done', false);

  if (error) throw error;
}
