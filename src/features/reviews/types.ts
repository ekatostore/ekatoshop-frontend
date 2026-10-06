export interface OwnReview {
  id: string;
  rating: number;
  body: string;
  photos: string[];
  status: "published" | "hidden";
  created_at: string;
  updated_at: string;
}

export interface StaffReview {
  id: string;
  rating: number;
  body: string;
  photos: string[];
  author: string;
  campaign_code: string | null;
  created_at: string;
  status: "published" | "hidden";
  hidden_reason: string;
  product: { id: string; title: string };
  order_id: string;
  customer_id: string;
}
