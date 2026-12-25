import api from "../api";

type SignatureImages = { signature: string; stamp: string };

// Kept only while this tab is open.
let images: SignatureImages | null = null;

const loadImage = async (name: keyof SignatureImages): Promise<string> => {
  const { data } = await api.get<Blob>(`/signatures/${name}`, { responseType: "blob" });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(data);
  });
};

export const getSignatureImages = () => images;

export const loadSignatureImages = async (): Promise<void> => {
  if (images) return;
  const [signature, stamp] = await Promise.all([loadImage("signature"), loadImage("stamp")]);
  images = { signature, stamp };
};
