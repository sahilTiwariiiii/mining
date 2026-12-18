export type GstApi = "E-way Bill" | "E-invoice";

export type GstStatus = "Not Submitted" | "Not Configured" | "Generated" | "Failed";

export type GstState = { status: GstStatus; message: string; at: string };

export type GstRequest = { docNo: string; date: string; total: number; vehicle?: string | undefined; gstin?: string | undefined };

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const isValidGstin = (value: string) => GSTIN.test(value.trim().toUpperCase());

// No provider credentials are configured, so nothing is sent to the government portal.
export async function submitGst(_api: GstApi, _req: GstRequest): Promise<{ status: GstStatus; message: string }> {
  return { status: "Not Configured", message: "GST provider not configured. Nothing was sent; the document is saved without it." };
}
