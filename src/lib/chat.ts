import { supabase } from './supabase';

export type Profile = {
  id: string;
  display_name: string | null;
  email: string | null;
  phone: string | null;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_anonymous: boolean;
  created_at: string;
};

export type ConversationSummary = {
  id: string;
  created_at: string;
  other: Profile | null;
  last_message: Message | null;
};

/** List the conversations the current user belongs to, with the other participant + last message. */
export async function listConversations(userId: string): Promise<ConversationSummary[]> {
  const { data: memberships, error } = await supabase
    .from('conversation_members')
    .select('conversation_id, conversations(id, created_at)')
    .eq('user_id', userId);

  if (error) throw error;

  const conversationIds = (memberships ?? []).map((m: any) => m.conversation_id);
  if (conversationIds.length === 0) return [];

  const [{ data: members }, { data: messages }] = await Promise.all([
    supabase
      .from('conversation_members')
      .select('conversation_id, user_id, profiles(id, display_name, email, phone)')
      .in('conversation_id', conversationIds),
    supabase
      .from('messages')
      .select('*')
      .in('conversation_id', conversationIds)
      .order('created_at', { ascending: false }),
  ]);

  const lastByConv = new Map<string, Message>();
  for (const m of messages ?? []) {
    if (!lastByConv.has(m.conversation_id)) lastByConv.set(m.conversation_id, m as Message);
  }

  const otherByConv = new Map<string, Profile>();
  for (const row of members ?? []) {
    const r = row as any;
    if (r.user_id !== userId && r.profiles) {
      otherByConv.set(r.conversation_id, r.profiles as Profile);
    }
  }

  return (memberships ?? [])
    .map((m: any) => ({
      id: m.conversation_id,
      created_at: m.conversations?.created_at ?? '',
      other: otherByConv.get(m.conversation_id) ?? null,
      last_message: lastByConv.get(m.conversation_id) ?? null,
    }))
    .sort((a, b) => {
      const ad = a.last_message?.created_at ?? a.created_at;
      const bd = b.last_message?.created_at ?? b.created_at;
      return bd.localeCompare(ad);
    });
}

/** Find a profile by exact email or phone match. */
export async function findProfileByContact(query: string): Promise<Profile | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, email, phone')
    .or(`email.eq.${trimmed},phone.eq.${trimmed}`)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return (data as Profile) ?? null;
}

/** Find an existing 1-on-1 conversation between two users, or create one. */
export async function getOrCreateDirectConversation(
  selfId: string,
  otherId: string,
): Promise<string> {
  const { data: mine, error: mineErr } = await supabase
    .from('conversation_members')
    .select('conversation_id')
    .eq('user_id', selfId);
  if (mineErr) throw mineErr;

  const myConvIds = (mine ?? []).map((m: any) => m.conversation_id);
  if (myConvIds.length > 0) {
    const { data: shared, error: sharedErr } = await supabase
      .from('conversation_members')
      .select('conversation_id')
      .eq('user_id', otherId)
      .in('conversation_id', myConvIds);
    if (sharedErr) throw sharedErr;
    if (shared && shared.length > 0) return shared[0].conversation_id;
  }

  const { data: conv, error: convErr } = await supabase
    .from('conversations')
    .insert({ created_by: selfId })
    .select('id')
    .single();
  if (convErr) throw convErr;

  const { error: memErr } = await supabase
    .from('conversation_members')
    .insert([
      { conversation_id: conv.id, user_id: selfId },
      { conversation_id: conv.id, user_id: otherId },
    ]);
  if (memErr) throw memErr;

  return conv.id;
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Message[];
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  content: string,
  isAnonymous: boolean,
): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content,
      is_anonymous: isAnonymous,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Message;
}

export async function getConversationOther(
  conversationId: string,
  selfId: string,
): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('conversation_members')
    .select('user_id, profiles(id, display_name, email, phone)')
    .eq('conversation_id', conversationId);
  if (error) throw error;
  const other = (data ?? []).find((r: any) => r.user_id !== selfId) as any;
  return other?.profiles ?? null;
}
