import Navbar from "@/components/Navbar";
import { NADOR_FACULTIES, getFacultyFilieres } from "@/lib/nadorData";
import { getCachedFacultyCounts } from "@/lib/cachedData";
import { FACULTY_CARDS_META } from "@/lib/appConfig";
import FacultiesDirectoryView, { FacultyItemData } from "@/components/FacultiesDirectoryView";

export const metadata = {
  title: "الكليات الأربع بالناظور | ApoDocs v1.0",
  description:
    "دليل كليات الناظور الأربع (FEGN, FLLAN, FSAN, FSJPN) مع روابط البوابات الرسمية وتصفح الوثائق الأكاديمية.",
};

export default async function FacultiesPage() {
  const counts = await getCachedFacultyCounts();

  const facultiesData: FacultyItemData[] = FACULTY_CARDS_META.map((meta) => {
    const faculty = NADOR_FACULTIES.find((f) => f.id === meta.id);
    const licenceFilieres = getFacultyFilieres(faculty, "LICENCE");
    const totalModules = licenceFilieres.reduce(
      (acc, fil) =>
        acc + fil.semesters.reduce((sAcc, sem) => sAcc + sem.modules.length, 0),
      0
    );

    return {
      id: meta.id,
      acronym: meta.acronym,
      name: meta.nameFr,
      nameAr: meta.nameAr,
      officialUrl: meta.officialUrl,
      entUrl: meta.entUrl,
      badgeColor: meta.badgeClass,
      borderColor: meta.borderHoverClass,
      description: meta.descriptionFr,
      specialties: [...meta.specialties],
      docCount: counts[meta.id] || 0,
      totalFilieres: licenceFilieres.length,
      totalModules,
    };
  });

  return (
    <div className="min-h-screen flex flex-col font-sans">
      <Navbar />
      <FacultiesDirectoryView facultiesData={facultiesData} />
    </div>
  );
}
