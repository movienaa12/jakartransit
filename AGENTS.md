## UI Rules
- Gunakan Tailwind CSS untuk semua styling. Jangan bikin file CSS baru.
- Gunakan komponen shadcn/ui dari `components/ui` sebelum bikin komponen sendiri.
- Kalau komponen yang dibutuhkan belum ada, install dengan `npx shadcn@latest add <nama>`.
- Pakai token warna shadcn (`bg-background`, `text-foreground`, `bg-primary`,
  `text-muted-foreground`, `border`), jangan pakai hex atau warna Tailwind mentah.
- Semua halaman harus responsive (mobile dulu, lalu `md:` dan `lg:`).