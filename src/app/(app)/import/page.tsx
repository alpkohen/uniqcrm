import { redirect } from "next/navigation";

// Importing moved into Ayarlar; old links and bookmarks still land there.
export default function ImportPage() {
  redirect("/settings?tab=import");
}
