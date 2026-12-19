import { RequireSession } from '@/features/auth/RequireSession';
import { PdfViewerScreen } from '@/features/documents/PdfViewerScreen';

// Offer letters and uploaded documents belong to the signed-in candidate.
export default function PdfViewerRoute() {
  return (
    <RequireSession>
      <PdfViewerScreen />
    </RequireSession>
  );
}
