// Backward-compatible re-export. The canonical skeleton primitive now lives in
// components/ui/Skeleton.tsx (shared shimmer clock + sweeping sheen). Payment
// components keep importing `{ Skeleton }` from here unchanged.

export { Skeleton, SkeletonText, SkeletonCircle, SkeletonImage, SKELETON } from '@/components/ui/Skeleton';
export { Skeleton as default } from '@/components/ui/Skeleton';
