import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FileTextIcon } from "lucide-react";
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@ctrl-k/lapis-react/components/attachment";
import { Bubble, BubbleContent } from "@ctrl-k/lapis-react/components/bubble";
import { Marker, MarkerContent } from "@ctrl-k/lapis-react/components/marker";
import { Message, MessageContent } from "@ctrl-k/lapis-react/components/message";
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@ctrl-k/lapis-react/components/message-scroller";
import { expectNoAxeViolations } from "./axe";

// Smoke tests for the adopted shadcn chat primitives (registry code, kept verbatim).
describe("shadcn chat primitives", () => {
  it("compose a transcript with a named log", async () => {
    const { container } = render(
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent>
              <MessageScrollerItem messageId="1">
                <Marker variant="separator">
                  <MarkerContent>Today</MarkerContent>
                </Marker>
              </MessageScrollerItem>
              <MessageScrollerItem messageId="2" scrollAnchor>
                <Message align="end">
                  <MessageContent>
                    <Bubble align="end">
                      <BubbleContent>Hello</BubbleContent>
                    </Bubble>
                    <Attachment state="uploading">
                      <AttachmentMedia>
                        <FileTextIcon />
                      </AttachmentMedia>
                      <AttachmentContent>
                        <AttachmentTitle>notes.pdf</AttachmentTitle>
                        <AttachmentDescription>Uploading…</AttachmentDescription>
                      </AttachmentContent>
                    </Attachment>
                  </MessageContent>
                </Message>
              </MessageScrollerItem>
            </MessageScrollerContent>
          </MessageScrollerViewport>
        </MessageScroller>
      </MessageScrollerProvider>
    );
    expect(screen.getByRole("log")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=message]")).toHaveAttribute("data-align", "end");
    expect(container.querySelector("[data-slot=attachment]")).toHaveAttribute("data-state", "uploading");
    await expectNoAxeViolations(container);
  });
});
