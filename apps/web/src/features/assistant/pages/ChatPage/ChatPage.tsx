import type { ChatMessage } from '@estoque/contracts';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import ChatProposalCard from '../../components/ChatProposalCard/ChatProposalCard';
import {
  isProposalPayload,
  proposalRequiresListSave,
  resolveProposalNavigatePath,
} from '../../components/ChatProposalCard/chatProposalCardCopy';
import EmptyState from '../../../../shared/ui/common/EmptyState/EmptyState';
import SpeechTextField from '../../../../shared/ui/voice/SpeechRecordButton/SpeechTextField';
import { useAppSnackbar } from '../../../../shared/lib/useAppSnackbar';
import { errorMessage } from '../../../../shared/api-client';
import { getChatSession, postChatMessage } from '../../api/chat';
import { generateShoppingList } from '../../../../shared/api/shopping';
import {
  pageHeaderSubtitleSx,
  pageLoadingBoxSx,
} from '../../../../shared/ui/styles/pageStyles';
import { CHAT_PAGE_CONFIG } from './chatPageConfig';
import { CHAT_PAGE_COPY } from './chatPageCopy';
import {
  bubbleMetaSx,
  bubbleRowSx,
  bubbleSx,
  messageColumnSx,
  composerBoxSx,
  messagesBoxSx,
  pageStackSpacing,
} from './ChatPage.styled';

export default function ChatPage() {
  const navigate = useNavigate();
  const { success, error } = useAppSnackbar();
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [ctaBusyId, setCtaBusyId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getChatSession();
      setSessionId(data.session.id || null);
      setMessages(data.messages);
    } catch (err) {
      error(errorMessage(err, CHAT_PAGE_COPY.loadError));
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!loading) scrollToBottom();
  }, [loading, messages, scrollToBottom]);

  const handleProposalCta = async (message: ChatMessage) => {
    const { payload } = message;
    if (ctaBusyId) return;

    const path = resolveProposalNavigatePath(payload, CHAT_PAGE_CONFIG.paths);

    if (proposalRequiresListSave(payload)) {
      setCtaBusyId(message.id);
      try {
        await generateShoppingList(CHAT_PAGE_CONFIG.shoppingListGenerateMode);
        success(CHAT_PAGE_COPY.saveListSuccess);
        navigate(path || CHAT_PAGE_CONFIG.paths.shoppingList);
      } catch (err) {
        error(errorMessage(err, CHAT_PAGE_COPY.saveListError));
      } finally {
        setCtaBusyId(null);
      }
      return;
    }

    if (path) {
      navigate(path);
    }
  };

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setDraft('');
    try {
      const data = await postChatMessage({
        message: text,
        sessionId,
      });
      setSessionId(data.session.id || sessionId);
      setMessages(data.messages);
    } catch (err) {
      setDraft(text);
      error(errorMessage(err, CHAT_PAGE_COPY.sendError));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  if (loading) {
    return (
      <Box sx={pageLoadingBoxSx}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Stack spacing={pageStackSpacing}>
      <Box>
        <Typography variant="h5">{CHAT_PAGE_COPY.title}</Typography>
        <Typography sx={pageHeaderSubtitleSx}>
          {CHAT_PAGE_COPY.subtitle}
        </Typography>
      </Box>

      <Box sx={messagesBoxSx}>
        {messages.length === 0 ? (
          <EmptyState
            size="sm"
            icon={ChatOutlinedIcon}
            title={CHAT_PAGE_COPY.emptyTitle}
            description={CHAT_PAGE_COPY.emptyDescription}
          />
        ) : (
          messages.map((message) => {
            const isUser = message.role === 'user';
            const showProposal = !isUser && isProposalPayload(message.payload);
            return (
              <Box key={message.id} sx={bubbleRowSx(isUser)}>
                <Box sx={messageColumnSx(isUser, showProposal)}>
                  <Box sx={bubbleSx(isUser)}>
                    <Typography variant="caption" sx={bubbleMetaSx(isUser)}>
                      {isUser ? CHAT_PAGE_COPY.you : CHAT_PAGE_COPY.assistant}
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {message.content}
                    </Typography>
                  </Box>
                  {showProposal ? (
                    <ChatProposalCard
                      payload={message.payload}
                      busy={ctaBusyId === message.id}
                      onCta={() => handleProposalCta(message)}
                    />
                  ) : null}
                </Box>
              </Box>
            );
          })
        )}
        <div ref={bottomRef} />
      </Box>

      <Box sx={composerBoxSx}>
        <SpeechTextField
          label={CHAT_PAGE_COPY.inputLabel}
          placeholder={CHAT_PAGE_COPY.inputPlaceholder}
          value={draft}
          onChange={setDraft}
          onKeyDown={handleKeyDown}
          fullWidth
          multiline
          minRows={1}
          maxRows={4}
          speechDisabled={sending}
          showSubmit
          submitType="button"
          onSubmitClick={handleSend}
          submitLoading={sending}
          submitDisabled={!draft.trim()}
          submitAriaLabel={CHAT_PAGE_COPY.send}
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { maxLength: CHAT_PAGE_CONFIG.maxMessageLength },
          }}
        />
      </Box>
    </Stack>
  );
}
