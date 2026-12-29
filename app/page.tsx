import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import HomeFeaturedSection from "@/components/HomeFeaturedSection";
import {
  getCachedApprovedCount,
  getCachedFacultyCounts,
  getCachedFeaturedDocuments,
} from "@/lib/cachedData";

export default async function Home() {
  const [totalCount, featuredDocuments, facultyCounts] = await Promise.all([
    getCachedApprovedCount(),
    getCachedFeaturedDocuments(18),
    getCachedFacultyCounts(),
  ]);

  return (
    <div className="min-h-screen flex flex-col selection:bg-blue-100 selection:text-blue-700 font-sans">
      <Navbar />

      <main className="flex-1 pb-16">
        <Hero totalCount={totalCount} facultyCounts={facultyCounts} />
        <HomeFeaturedSection documents={featuredDocuments} totalCount={totalCount} />
      </main>
    </div>
  );
}
