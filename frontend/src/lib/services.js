import axios from "axios";
import { supabase } from "./supabase";

export function readPdf(file) {
  if (!file || file.size > 3 * 1024 * 1024) throw new Error("Choose a PDF up to 3 MB.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(new Error("Could not open the PDF."));
    reader.readAsDataURL(file);
  });
}

export async function lawHelp(userId, action, data, progress) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!userId || session?.user?.id !== userId) throw new Error("Please sign in again.");
  try {
    const response = await axios.post("/api/lawhelp", { ...data, action }, {
      headers: { Authorization: "Bearer " + session.access_token },
      timeout: 65000,
      onUploadProgress: progress,
    });
    if (!response.headers["content-type"]?.includes("application/json")) throw new Error();
    return response.data;
  } catch (err) {
    throw new Error(err.response?.data?.error || "LawHelp is temporarily unavailable. Please try again.");
  }
}
