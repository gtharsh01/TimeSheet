// app/en/dashboard/listview/page.tsx
import React, { Suspense } from "react";
import ListViewClient from "@/pages/dashboard/listview/page";

export default function ListViewPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ListViewClient />
    </Suspense>
  );
}
