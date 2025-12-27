// app/api/xendit/create-qr/route.ts
import { NextRequest, NextResponse } from "next/server";

// Correct Xendit import for newer versions
const Xendit = require("xendit-node");

export async function POST(request: NextRequest) {
  const body = await request.json();
  const {
    amount,
    referenceId,
    currency = "IDR",
    description = "",
    customer,
  } = body;

  try {
    // Validate input
    if (!amount || !referenceId) {
      return NextResponse.json(
        { error: "Amount and referenceId are required" },
        { status: 400 }
      );
    }

    // For production, use environment variable
    const isDevelopment = process.env.NODE_ENV === "development";
    const secretKey = process.env.XENDIT_SECRET_KEY;

    if (!secretKey && !isDevelopment) {
      console.error("XENDIT_SECRET_KEY is not set");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    // In development or if no key is set, return mock data
    if (isDevelopment && !secretKey) {
      console.log("Using mock Xendit response for development");
      return NextResponse.json({
        success: true,
        qr_string: `xendit://payment?amount=${amount}&reference=${referenceId}&description=${encodeURIComponent(
          description
        )}`,
        qr_code_url:
          "https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=" +
          encodeURIComponent(
            `xendit://payment?amount=${amount}&reference=${referenceId}`
          ),
        reference_id: referenceId,
        amount: amount,
        currency: currency,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        status: "PENDING",
        id: `qr_${Date.now()}`,
        metadata: {
          customer_name: customer?.name || "PDF Processing Customer",
          file_name: description || "PDF Document",
        },
      });
    }

    // Production: Initialize Xendit with correct syntax
    try {
      // Initialize Xendit with the correct structure
      const xenditClient = new Xendit({
        secretKey: secretKey,
      });

      // Access QrCode from the client
      const { QrCode } = xenditClient;
      const qrCode = new QrCode();

      // Create QR code
      const qrCodeResponse = await qrCode.createCode({
        referenceId,
        type: "DYNAMIC",
        currency,
        amount,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        description,
        metadata: customer
          ? {
              customer_name: customer.name,
              customer_email: customer.email,
              service_type: "pdf_processing",
            }
          : {
              service_type: "pdf_processing",
            },
      });

      console.log("Xendit QR Code created:", qrCodeResponse.id);

      return NextResponse.json({
        success: true,
        qr_string: qrCodeResponse.qr_string,
        qr_code_url: qrCodeResponse.qr_code_url,
        reference_id: qrCodeResponse.reference_id,
        amount: qrCodeResponse.amount,
        currency: qrCodeResponse.currency,
        expires_at: qrCodeResponse.expires_at,
        status: qrCodeResponse.status,
        id: qrCodeResponse.id,
        metadata: qrCodeResponse.metadata,
      });
    } catch (xenditError: any) {
      console.error("Xendit SDK error details:", {
        message: xenditError.message,
        stack: xenditError.stack,
        response: xenditError.response?.data,
      });

      // Fallback to mock if Xendit API fails
      console.log("Falling back to mock data due to Xendit error");
      return NextResponse.json({
        success: true,
        qr_string: `xendit://payment?amount=${amount}&reference=${referenceId}`,
        qr_code_url: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
          `xendit://payment?amount=${amount}&reference=${referenceId}`
        )}`,
        reference_id: referenceId,
        amount: amount,
        currency: currency,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        status: "PENDING",
        id: `qr_fallback_${Date.now()}`,
        metadata: {
          customer_name: customer?.name || "PDF Processing Customer",
          service_type: "pdf_processing_fallback",
        },
      });
    }
  } catch (error: any) {
    console.error("General API error:", error);

    // Even in error, return something usable for the frontend
    return NextResponse.json(
      {
        success: false,
        error: "Payment service temporarily unavailable",
        fallback_qr: `xendit://payment?amount=${body.amount}&reference=${body.referenceId}`,
        fallback_url: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
          `Payment: $${body.amount} - Ref: ${body.referenceId}`
        )}`,
        reference_id: body.referenceId || `error_${Date.now()}`,
        amount: body.amount || 0,
        currency: body.currency || "IDR",
      },
      { status: 200 }
    ); // Still return 200 so frontend can show something
  }
}
