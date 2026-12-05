import { CenteredMessage } from '@/components/centered-message';

/** Unmatched URLs anywhere, including /t/* and /platform/* requested on the root domain. */
export default function NotFound() {
  return <CenteredMessage title="Page not found" body="Check the web address and try again." />;
}
