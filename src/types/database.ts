import type { Doc } from "@/lib/content/types";

export type ResourceType = "free" | "paid";
export type MediaType = "image" | "video";
export type EventType = "view" | "share" | "click";
export type IssueStatus = "draft" | "scheduled" | "sending" | "sent" | "failed";

export type Resource = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  type: ResourceType;
  image: string;
  content: string;
  content_json: Doc | null;
  published_at: string;
  read_time: string;
  price: number | null;
  is_published: boolean;
  author_email: string | null;
  featured: boolean;
  views: number;
  created_at: string;
  updated_at: string;
};

export type Media = {
  id: string;
  resource_id: string | null;
  url: string;
  type: MediaType;
  filename: string;
  size_bytes: number | null;
  mime_type: string | null;
  alt: string;
  path: string;
  created_at: string;
};

export type Analytics = {
  id: string;
  resource_id: string;
  event_type: EventType;
  platform: string | null;
  created_at: string;
};

export type ResourceStats = {
  views_count: number;
  shares_count: number;
  facebook_shares: number;
  linkedin_shares: number;
  twitter_shares: number;
};

export type Subscriber = {
  id: string;
  email: string;
  unsubscribe_token: string;
  confirm_token: string;
  confirm_sent_at: string | null;
  confirmed: boolean;
  subscribed_at: string;
  unsubscribed_at: string | null;
};

export type Issue = {
  id: string;
  slug: string;
  subject: string;
  preheader: string;
  content: Doc;
  status: IssueStatus;
  show_on_web: boolean;
  scheduled_at: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
};

export type IssueVersion = {
  id: string;
  issue_id: string;
  subject: string;
  content: Doc;
  created_at: string;
};

export type IssueSend = {
  id: string;
  issue_id: string;
  subscriber_id: string;
  batch_no: number;
  status: "pending" | "sending" | "sent" | "failed" | "skipped";
  provider_id: string | null;
  error: string | null;
  claimed_at: string | null;
  first_claimed_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  opened_at: string | null;
  clicked_at: string | null;
  bounced_at: string | null;
};

export type IssueStats = {
  total: number;
  pending: number;
  sent: number;
  failed: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
};

type Table<Row> = { Row: Row; Insert: Partial<Row>; Update: Partial<Row>; Relationships: [] };

export type Database = {
  public: {
    Tables: {
      resources: Table<Resource>;
      media: Table<Media>;
      analytics: Table<Analytics>;
      subscribers: Table<Subscriber>;
      issues: Table<Issue>;
      issue_versions: Table<IssueVersion>;
      issue_sends: Table<IssueSend>;
    };
    Views: { [_ in never]: never };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      increment_views: { Args: { resource_uuid: string }; Returns: undefined };
      get_resource_stats: { Args: { resource_uuid: string }; Returns: ResourceStats[] };
      queue_issue: { Args: { p_issue: string }; Returns: number };
      claim_issue_batch: {
        Args: { p_issue: string };
        Returns: { send_id: string; batch: number; email: string; unsubscribe_token: string }[];
      };
      issue_stats: { Args: { p_issue: string }; Returns: IssueStats[] };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
