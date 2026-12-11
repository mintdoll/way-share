export interface RouteEngagement {
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  isSaved: boolean;
}

export interface RouteCommentRecord {
  id: number;
  routeId: number;
  authorId: number;
  author: {
    username: string;
    displayName: string;
  };
  body: string;
  createdAt: string;
}

export interface SavedRouteRecord {
  id: number;
  userId: number;
  routeId: number;
  createdAt: string;
}
