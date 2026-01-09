import { anthropic } from '@ai-sdk/anthropic';
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  convertToModelMessages,
  UIMessage,
} from 'ai';

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages, expectedCounter }: { messages: UIMessage[]; expectedCounter: number } = await req.json();

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      // Send the expected counter value that was passed from the client
      // This allows us to verify what value the client *thought* it was sending
      writer.write({
        type: 'data-counter-echo',
        data: {
          expectedCounter,
          timestamp: Date.now(),
        },
      });

      const result = streamText({
        model: anthropic('claude-sonnet-4-20250514'),
        messages: await convertToModelMessages(messages),
      });

      writer.merge(result.toUIMessageStream());
    },
  });

  return createUIMessageStreamResponse({ stream });
}
