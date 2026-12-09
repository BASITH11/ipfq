import { requireAdminPage } from "@/lib/auth";
import { loadLibrary, mediaUsage } from "@/lib/admin/queries";
import { MediaLibrary } from "./MediaLibrary";

export const metadata = { title: "Image library" };

export default async function MediaPage() {
  await requireAdminPage();
  const library = await loadLibrary();
  const usage: Record<number, string[]> = {};
  for (const m of library) usage[m.id] = await mediaUsage(m.id);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy">Image library</h1>
        <p className="text-sm text-grey">Every image on the website. Uploads are automatically resized for fast loading; your original file is kept safely for re-cropping.</p>
      </div>
      <MediaLibrary library={library} usage={usage} />
    </div>
  );
}
