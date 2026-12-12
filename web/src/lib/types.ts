export type PostStatus = "draft" | "published" | "scheduled";

export type Category = {
  id: string;
  name: string;
  slug: string;
  created_at?: string;
};

export type Tag = {
  id: string;
  name: string;
  slug: string;
  created_at?: string;
};

export type Post = {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  featured_image_url: string | null;
  cover_image_url?: string | null;
  cover_image_caption?: string | null;
  cover_image_credit?: string | null;
  status: PostStatus | string | null;
  published: boolean | null;
  category_id: string | null;
  author_id: string | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  scheduled_at?: string | null;
  summary?: string | null;
  url?: string | null;
  category?: string | null;
  tags?: string[] | null;
  featured?: boolean | null;
  cover_theme?: string | null;
  author_anonymous?: boolean | null;
  author?: string | null;
  read_time_minutes?: number | null;
  categories?: Category | null;
  post_tags?: { tag_id: string; tags: Tag | null }[] | null;
};

export type PostWithRelations = Post & {
  categories: Category | null;
  post_tags: { tag_id: string; tags: Tag | null }[] | null;
};

export type BlogStats = {
  total: number;
  drafts: number;
  published: number;
  scheduled: number;
  likes?: number;
  commentsTotal?: number;
  commentsHidden?: number;
  emailSent?: number;
  emailFailed?: number;
  commentsPending?: number;
  storiesPending?: number | null;
  messagesNew?: number | null;
};

export type CommentStatus = "visible" | "hidden" | "pending";

export type StorySubmission = {
  id: string;
  title: string;
  body: string;
  is_anonymous: boolean;
  author_name: string | null;
  email: string | null;
  status: "pending" | "approved" | "declined" | string;
  created_at: string;
};

export type CommunityMessage = {
  id: string;
  kind: "feedback" | "writer" | "volunteer" | "programme" | string;
  name: string | null;
  email: string;
  subject: string | null;
  message: string;
  status: "new" | "reviewed" | "closed" | string;
  created_at: string;
};

export type BlogComment = {
  id: number;
  post_id: string;
  nick: string | null;
  text: string;
  timestamp: string;
  user_id: string | null;
  status: CommentStatus | string | null;
};

export type EmailLog = {
  id: number;
  post_id: number;
  email: string;
  status: string;
  timestamp: string;
  attempts: number | null;
  error_message: string | null;
  retry_at: string | null;
  posts?: { id: number; title: string | null; slug: string | null } | null;
};
