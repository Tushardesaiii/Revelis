import type { Review } from '@/types';
import type { IReviewService } from '../types';
import { mockReviews } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const reviews: Review[] = [...mockReviews];

export class MockReviewService implements IReviewService {
  async getEventReviews(eventId: string): Promise<Review[]> {
    await delay();
    return reviews.filter((r) => r.eventId === eventId);
  }

  async submitReview(
    eventId: string,
    data: Omit<Review, 'id' | 'createdAt'>,
  ): Promise<Review> {
    await delay(300);
    const review: Review = {
      ...data,
      id: `r_${Date.now()}`,
      eventId,
      createdAt: new Date().toISOString(),
    };
    reviews.push(review);
    return review;
  }
}
