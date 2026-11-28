"use client";

import { useState, useTransition } from "react";
import { addComment } from "@/app/actions";

type CommentItem = {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
};

type ActivityItem = {
  id: string;
  actorName: string;
  fromStatus: string;
  toStatus: string;
  occurredAt: string;
};

type CommentsActivityProps = {
  workspaceId: string;
  taskId: string;
  canComment: boolean;
  comments: CommentItem[];
  activities: ActivityItem[];
};

const dateLabel = (value: string) => new Intl.DateTimeFormat("en", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
}).format(new Date(value));
const activityDateLabel = (value: string) => new Intl.DateTimeFormat("en", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC",
}).format(new Date(value));

export function CommentsActivity({ workspaceId, taskId, canComment, comments: initialComments, activities }: CommentsActivityProps) {
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [isPending, startTransition] = useTransition();

  function submitComment(data: FormData) {
    setError(null);
    setNotice("");
    startTransition(async () => {
      const result = await addComment(data);
      if (result.error) {
        setError(result.error);
        return;
      }
      const newComment = result.comment;
      if (newComment) {
        setComments((current) => current.some((comment) => comment.id === newComment.id)
          ? current
          : [newComment, ...current]);
        setBody("");
        setNotice("Comment added.");
      }
    });
  }

  return (
    <details className="task-history">
      <summary>Comments & activity <span>{comments.length + activities.length}</span></summary>
      <div className="history-content">
        <div className="history-title">COMMENTS</div>
        {comments.length ? comments.map((comment) => (
          <p className="comment-item" key={comment.id}>
            <strong>{comment.authorName}</strong>
            <small>{dateLabel(comment.createdAt)}</small>
            <span>{comment.body}</span>
          </p>
        )) : <p className="muted">No comments yet.</p>}
        {canComment && <form action={submitComment} className="comment-form" aria-busy={isPending}>
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="taskId" value={taskId} />
          <label><span className="sr-only">Add a comment</span><textarea
            name="body" maxLength={1000} minLength={2} required rows={2}
            placeholder="Add a comment…" value={body} onChange={(event) => setBody(event.target.value)}
          /></label>
          <button className="button small" type="submit" disabled={isPending || body.trim().length < 2}>
            {isPending ? "Saving…" : "Comment"}
          </button>
        </form>}
        {error && <p className="alert error" role="alert">{error}</p>}
        <p className="sr-only" role="status" aria-live="polite">{isPending ? "Saving comment." : notice}</p>
        <div className="history-title activity-title">ACTIVITY</div>
        {activities.length ? activities.map((activity) => (
          <p className="activity-item" key={activity.id}>
            <span className="activity-dot" /> <strong>{activity.actorName}</strong> moved {activity.fromStatus} → {activity.toStatus}
            <small>{activityDateLabel(activity.occurredAt)}</small>
          </p>
        )) : <p className="muted">Status changes will appear here.</p>}
      </div>
    </details>
  );
}
