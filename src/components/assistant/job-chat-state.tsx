"use client";
import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import { askHomeAction } from "@/app/[locale]/home-chat-actions";
import { initialHomeChatState } from "@/modules/home-intelligence/chat-contracts";

const JobConversation = createContext<ReturnType<typeof useJobConversationState> | null>(null);
function useJobConversationState() {
  const [message, setMessage] = useState("");
  const reply = useActionState(async (state: typeof initialHomeChatState, data: FormData) => {
    const result = await askHomeAction(state, data);
    setMessage("");
    return result;
  }, initialHomeChatState);
  return { reply, message, setMessage };
}
export const useJobConversation = () => useContext(JobConversation);

const QuoteUnsaved = createContext(false);
const SetQuoteUnsaved = createContext<Dispatch<SetStateAction<boolean>> | null>(null);

/** In-memory conversation and unsaved flag; the layout resets this boundary on identity changes. */
export function JobChatStateProvider({ children }: { children: ReactNode }) {
  const [unsaved, setUnsaved] = useState(false);
  const conversation = useJobConversationState();
  return (
    <JobConversation value={conversation}>
      <SetQuoteUnsaved value={setUnsaved}>
        <QuoteUnsaved value={unsaved}>{children}</QuoteUnsaved>
      </SetQuoteUnsaved>
    </JobConversation>
  );
}

export function useQuoteUnsavedChanges() {
  return useContext(QuoteUnsaved);
}

/** Share the editor's existing dirty flag and clear it when the editor leaves. */
export function useReportQuoteUnsavedChanges(dirty: boolean) {
  const setUnsaved = useContext(SetQuoteUnsaved);
  useEffect(() => {
    setUnsaved?.(dirty);
    return () => setUnsaved?.(false);
  }, [dirty, setUnsaved]);
}
