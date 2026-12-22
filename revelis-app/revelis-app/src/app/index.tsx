// Initial route. Renders only the brand launch loader — all routing decisions
// live in the root layout and fire once the session has hydrated, so an
// authenticated user is taken straight to Home with no auth-screen flash.
import BrandLoader from '@/components/BrandLoader';

export default function Index() {
  return <BrandLoader />;
}
