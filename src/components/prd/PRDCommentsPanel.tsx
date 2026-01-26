import React, { useState } from 'react';
import { MessageSquare, Send, Check, X, Trash2, Reply } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { PRDComment } from '@/hooks/usePRDComments';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface PRDCommentsPanelProps {
  sectionKey: string;
  sectionLabel: string;
  comments: PRDComment[];
  onAddComment: (content: string, parentId?: string) => Promise<void>;
  onResolveComment: (id: string, isResolved: boolean) => Promise<void>;
  onDeleteComment: (id: string) => Promise<void>;
}

export function PRDCommentsPanel({
  sectionKey,
  sectionLabel,
  comments,
  onAddComment,
  onResolveComment,
  onDeleteComment,
}: PRDCommentsPanelProps) {
  const { user, profile } = useAuth();
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sectionComments = comments.filter((c) => c.section_key === sectionKey);
  const rootComments = sectionComments.filter((c) => !c.parent_id);
  const unresolvedCount = sectionComments.filter((c) => !c.is_resolved && !c.parent_id).length;

  const getReplies = (parentId: string) =>
    sectionComments.filter((c) => c.parent_id === parentId);

  const handleSubmit = async () => {
    if (!newComment.trim()) return;
    setIsSubmitting(true);
    try {
      await onAddComment(newComment.trim());
      setNewComment('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReply = async (parentId: string) => {
    if (!replyContent.trim()) return;
    setIsSubmitting(true);
    try {
      await onAddComment(replyContent.trim(), parentId);
      setReplyContent('');
      setReplyingTo(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getInitials = (userId: string) => {
    if (profile && user?.id === userId) {
      return profile.full_name?.slice(0, 2).toUpperCase() || 'ME';
    }
    return 'U';
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          <MessageSquare className="h-4 w-4" />
          {unresolvedCount > 0 && (
            <Badge variant="secondary" className="h-5 px-1.5">
              {unresolvedCount}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Comments
          </SheetTitle>
          <SheetDescription>
            Feedback and discussion on {sectionLabel}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col h-[calc(100vh-180px)] mt-4">
          {/* Comments List */}
          <ScrollArea className="flex-1 pr-4">
            <div className="space-y-4">
              {rootComments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No comments yet</p>
                  <p className="text-xs">Be the first to leave feedback</p>
                </div>
              ) : (
                rootComments.map((comment) => {
                  const replies = getReplies(comment.id);
                  return (
                    <div
                      key={comment.id}
                      className={cn(
                        'border rounded-lg p-3 space-y-3',
                        comment.is_resolved && 'opacity-60 bg-muted/30'
                      )}
                    >
                      {/* Comment Header */}
                      <div className="flex items-start gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">
                            {getInitials(comment.user_id)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">
                              {user?.id === comment.user_id ? 'You' : 'Team Member'}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatDate(comment.created_at)}
                            </span>
                            {comment.is_resolved && (
                              <Badge variant="outline" className="text-success">
                                Resolved
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm mt-1 whitespace-pre-wrap">
                            {comment.content}
                          </p>
                        </div>
                      </div>

                      {/* Comment Actions */}
                      <div className="flex items-center gap-2 pl-11">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => setReplyingTo(comment.id)}
                        >
                          <Reply className="h-3 w-3 mr-1" />
                          Reply
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => onResolveComment(comment.id, !comment.is_resolved)}
                        >
                          {comment.is_resolved ? (
                            <>
                              <X className="h-3 w-3 mr-1" />
                              Reopen
                            </>
                          ) : (
                            <>
                              <Check className="h-3 w-3 mr-1" />
                              Resolve
                            </>
                          )}
                        </Button>
                        {user?.id === comment.user_id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                            onClick={() => onDeleteComment(comment.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>

                      {/* Replies */}
                      {replies.length > 0 && (
                        <div className="pl-11 space-y-3 border-l-2 border-muted ml-4">
                          {replies.map((reply) => (
                            <div key={reply.id} className="pl-3">
                              <div className="flex items-start gap-2">
                                <Avatar className="h-6 w-6">
                                  <AvatarFallback className="text-xs">
                                    {getInitials(reply.user_id)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium">
                                      {user?.id === reply.user_id ? 'You' : 'Team Member'}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      {formatDate(reply.created_at)}
                                    </span>
                                  </div>
                                  <p className="text-sm mt-0.5 whitespace-pre-wrap">
                                    {reply.content}
                                  </p>
                                </div>
                                {user?.id === reply.user_id && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                    onClick={() => onDeleteComment(reply.id)}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Reply Input */}
                      {replyingTo === comment.id && (
                        <div className="pl-11 flex gap-2">
                          <Textarea
                            placeholder="Write a reply..."
                            value={replyContent}
                            onChange={(e) => setReplyContent(e.target.value)}
                            rows={2}
                            className="text-sm"
                          />
                          <div className="flex flex-col gap-1">
                            <Button
                              size="sm"
                              onClick={() => handleReply(comment.id)}
                              disabled={isSubmitting || !replyContent.trim()}
                            >
                              <Send className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setReplyingTo(null);
                                setReplyContent('');
                              }}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>

          {/* New Comment Input */}
          <div className="border-t pt-4 mt-4">
            <div className="flex gap-2">
              <Textarea
                placeholder="Add a comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                rows={3}
                className="text-sm"
              />
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting || !newComment.trim()}
                className="self-end"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
