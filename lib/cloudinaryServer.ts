import { v2 as cloudinary } from "cloudinary";

export function configureCloudinary() {
  if (process.env.CLOUDINARY_URL) {
    cloudinary.config({
      cloudinary_url: process.env.CLOUDINARY_URL,
      secure: true,
    });
  } else {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }
  return cloudinary;
}

/**
 * Extracts the Cloudinary public_id from a Cloudinary URL.
 * Handles both raw assets (PDFs preserving extension in public_id)
 * and image/auto assets (with or without version and extension).
 */
export function extractCloudinaryPublicId(url: string): string | null {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return null;
  }

  try {
    const uploadParts = url.split(/\/upload\//);
    if (uploadParts.length < 2) return null;

    const pathAfterUpload = uploadParts[1].split("?")[0].split("#")[0];
    const segments = pathAfterUpload.split("/");

    if (segments.length > 0 && /^v\d+$/.test(segments[0])) {
      segments.shift();
    }

    const publicId = segments.join("/");
    return publicId ? decodeURIComponent(publicId) : null;
  } catch (error) {
    console.error("Erreur lors de l'extraction du public_id Cloudinary:", error);
    return null;
  }
}

/**
 * Best-effort deletion of a Cloudinary asset (handles both raw PDFs and images).
 */
export async function destroyCloudinaryAsset(fileUrl: string): Promise<void> {
  const publicId = extractCloudinaryPublicId(fileUrl);
  if (!publicId) return;

  configureCloudinary();

  const isPdf = /\.pdf($|\?)/i.test(fileUrl) || fileUrl.includes("/raw/upload/");
  const firstType: "raw" | "image" = isPdf ? "raw" : "image";
  const secondType: "raw" | "image" = firstType === "raw" ? "image" : "raw";

  try {
    const publicIdToUse =
      firstType === "image" ? publicId.replace(/\.[^/.]+$/, "") : publicId;
    const firstRes = await cloudinary.uploader.destroy(publicIdToUse, {
      resource_type: firstType,
      invalidate: true,
    });

    if (firstRes.result !== "ok") {
      const fallbackId =
        secondType === "image" ? publicId.replace(/\.[^/.]+$/, "") : publicId;
      await cloudinary.uploader.destroy(fallbackId, {
        resource_type: secondType,
        invalidate: true,
      });
    }
  } catch (error) {
    console.warn(`[Cloudinary Destroy] Warning for ${publicId}:`, error);
  }
}

/**
 * Uploads a Buffer (e.g. enhanced PDF or image) to Cloudinary and returns its secure URL.
 */
export async function uploadBufferToCloudinary(
  buffer: Buffer,
  isPdf: boolean,
  extWithDot: string
): Promise<string> {
  configureCloudinary();
  const baseName = `apodocs_enhanced_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  return await new Promise<string>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "apodocs",
        resource_type: isPdf ? "raw" : "image",
        public_id: isPdf ? `${baseName}.pdf` : baseName,
        ...(isPdf ? {} : { format: extWithDot.replace(/^\./, "") || "jpg" }),
      },
      (error, result) => {
        if (error) reject(error);
        else if (!result?.secure_url)
          reject(new Error("URL Cloudinary manquante après téléversement."));
        else resolve(result.secure_url);
      }
    );
    uploadStream.end(buffer);
  });
}
