export type Photo = {
  id: string;
  created_at: string;
  author: string;
  review: string | null;
  path: string;
  url: string;
  category: string | null;
  caption: string | null;
  score: number | null;
  status: "pending" | "done" | "failed";
};

export type Scene = {
  photo_id: string;
  url: string;
  text: string;
  quote: string;
  quote_author: string;
};

export type Recap = {
  id: string;
  created_at: string;
  title: string;
  post: string;
  scenes: { scenes: Scene[]; photos: number; people: number };
};
