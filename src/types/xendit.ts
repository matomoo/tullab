// types/xendit.ts
export interface XenditQRCodeRequest {
  amount: number;
  referenceId: string;
  currency?: string;
  description?: string;
  customer?: {
    name: string;
    email?: string;
    phone?: string;
  };
}

export interface XenditQRCodeResponse {
  success: boolean;
  qr_string: string;
  qr_code_url: string;
  reference_id: string;
  amount: number;
  currency: string;
  expires_at: string;
  status: string;
  id?: string;
  metadata?: {
    customer_name?: string;
    customer_email?: string;
    service_type?: string;
  };
}

export interface XenditPaymentStatus {
  success: boolean;
  status: "PENDING" | "COMPLETED" | "FAILED" | "EXPIRED";
  reference_id: string;
  amount: number;
  currency: string;
  paid_at?: string;
  failure_code?: string;
}
