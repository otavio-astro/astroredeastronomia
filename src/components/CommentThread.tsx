import { useState, type ReactNode } from "react";
import { threadComments } from "@/lib/comments";
import type { Comment } from "@/lib/astro";

export function CommentThread({ comments, render, onReply }: { comments: Comment[]; render: (c: Comment) => ReactNode; onReply: (c: Comment) => void }) {
  return <>{threadComments(comments).map(({ comment, replies }) => <Thread key={comment.id} comment={comment} replies={replies} render={render} onReply={onReply} />)}</>;
}

function Thread({ comment, replies, render, onReply }: { comment: Comment; replies: Comment[]; render: (c: Comment) => ReactNode; onReply: (c: Comment) => void }) {
  const [open, setOpen] = useState(false);
  const shown = replies.length > 2 && !open ? [] : replies;
  const btn = (c: Comment) => <button type="button" onClick={() => onReply(c)} className="text-xs font-medium text-muted-foreground hover:text-primary">Responder</button>;
  return (
    <div className="space-y-1">
      {render(comment)}{btn(comment)}
      {replies.length > 0 && (
        <div className="ml-6 space-y-1 border-l border-border pl-3">
          {replies.length > 2 && <button type="button" onClick={() => setOpen(!open)} className="text-xs font-semibold text-primary">{open ? "Recolher respostas" : `Ver ${replies.length} respostas`}</button>}
          {shown.map((r) => <div key={r.id} className="space-y-1">{render(r)}{btn(r)}</div>)}
        </div>
      )}
    </div>
  );
}
