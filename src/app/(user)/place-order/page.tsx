'use client';

import { TwH3 } from '@components/ui2/typography/typography';
import { useState, useRef } from 'react';
import QRCode from 'react-qr-code';

interface XenditResponse {
  success: boolean;
  qr_string: string;
  qr_code_url: string;
  reference_id: string;
  amount: number;
  currency: string;
  expires_at: string;
  status: string;
  id?: string;
  metadata?: any;
}

interface PaymentData {
  amount: number;
  referenceId: string;
  description: string;
  customer?: {
    name: string;
    email?: string;
  };
}

export default function PDFProcessingPage() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [price, setPrice] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string>('idle');
  const [xenditResponse, setXenditResponse] = useState<XenditResponse | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [paymentDetails, setPaymentDetails] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const PRICE_PER_PAGE = 100;

  // Handle PDF file upload
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert('Please upload a PDF file');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      alert('File size too large. Please upload PDF smaller than 20MB.');
      return;
    }

    setPdfFile(file);
    setIsProcessing(true);
    setPageCount(0);
    setPrice(0);
    setQrCodeData(null);
    setXenditResponse(null);
    setPaymentId(null);

    try {
      const pageCount = await countPagesWithBrowserAPI(file);
      setPageCount(pageCount);
      setPrice(pageCount * PRICE_PER_PAGE);
    } catch (error) {
      console.error('Error with browser API, using fallback:', error);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const uint8Array = new Uint8Array(arrayBuffer);
        const pageCount = countPagesRobust(uint8Array);
        setPageCount(pageCount);
        setPrice(pageCount * PRICE_PER_PAGE);
      } catch (fallbackError) {
        console.error('All methods failed:', fallbackError);
        setPageCount(1);
        setPrice(1 * PRICE_PER_PAGE);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // Generate Xendit QR Code
  const generateXenditQRCode = async () => {
    if (!pdfFile || price === 0) return;

    setIsProcessing(true);
    setPaymentStatus('initiating');

    try {
      const referenceId = `PDF-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      setPaymentId(referenceId);

      const paymentData: PaymentData = {
        amount: price,
        referenceId,
        description: `PDF Processing: ${pdfFile.name} (${pageCount} pages)`,
        customer: {
          name: "PDF Processing Customer",
          email: "customer@example.com" // You can get this from user input
        }
      };

      // Call Xendit API
      const response = await fetch('/api/xendit/create-qr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(paymentData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create payment');
      }

      if (!data.success) {
        throw new Error(data.error || 'Payment creation failed');
      }

      // Store Xendit response
      setXenditResponse(data);

      // Use Xendit's QR string for the QR code
      setQrCodeData(data.qr_string);
      setPaymentStatus('pending');

      // Start polling for payment status
      startPaymentPolling(data.reference_id);

    } catch (error: any) {
      console.error('Error generating Xendit QR code:', error);
      alert(`Error: ${error.message || 'Failed to generate payment QR code'}`);
      setPaymentStatus('failed');
    } finally {
      setIsProcessing(false);
    }
  };

  // Poll payment status
  const startPaymentPolling = (referenceId: string) => {
    const checkInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/xendit?reference_id=${referenceId}`);
        const data = await response.json();

        if (data.success) {
          setPaymentDetails(data);

          if (data.status === 'COMPLETED') {
            setPaymentStatus('completed');
            clearInterval(checkInterval);
            // Process the PDF after successful payment
            processPDFAfterPayment();
          } else if (data.status === 'FAILED') {
            setPaymentStatus('failed');
            clearInterval(checkInterval);
          }
          // If still pending, continue polling
        }
      } catch (error) {
        console.error('Error checking payment status:', error);
      }
    }, 3000); // Check every 3 seconds

    // Stop polling after 30 minutes
    setTimeout(() => {
      clearInterval(checkInterval);
      if (paymentStatus === 'pending') {
        setPaymentStatus('expired');
      }
    }, 30 * 60 * 1000);
  };

  // Process PDF after payment (you can implement this)
  const processPDFAfterPayment = async () => {
    if (!pdfFile) return;

    // Here you would implement your actual PDF processing
    console.log('Processing PDF after payment:', pdfFile.name);

    // Example: Upload to your processing service
    // const formData = new FormData();
    // formData.append('pdf', pdfFile);
    // formData.append('paymentId', paymentId!);

    // const response = await fetch('/api/process-pdf', {
    //   method: 'POST',
    //   body: formData,
    // });

    alert('Payment successful! Your PDF is now being processed.');
  };

  // Reset form
  const resetForm = () => {
    setPdfFile(null);
    setPageCount(0);
    setPrice(0);
    setQrCodeData(null);
    setPaymentStatus('idle');
    setXenditResponse(null);
    setPaymentId(null);
    setPaymentDetails(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  // Format expiry time
  const formatExpiryTime = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const now = new Date();
    const diffMs = expiry.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffMins < 60) {
      return `${diffMins} minutes`;
    } else {
      return `${Math.floor(diffMins / 60)} hours`;
    }
  };

  // Method 1: Use browser's PDF rendering API (most accurate)
  const countPagesWithBrowserAPI = async (file: File): Promise<number> => {
    return new Promise((resolve, reject) => {
      // Create object URL for the file
      const fileURL = URL.createObjectURL(file);

      // Try to use PDF.js from CDN dynamically
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.onload = async () => {
        try {
          // @ts-ignore - pdfjsLib will be available from CDN
          const pdfjsLib = window.pdfjsLib;
          pdfjsLib.GlobalWorkerOptions.workerSrc =
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

          const loadingTask = pdfjsLib.getDocument(fileURL);
          const pdf = await loadingTask.promise;
          const pageCount = pdf.numPages;

          // Clean up
          URL.revokeObjectURL(fileURL);
          resolve(pageCount);
        } catch (error) {
          URL.revokeObjectURL(fileURL);
          reject(error);
        }
      };

      script.onerror = () => {
        URL.revokeObjectURL(fileURL);
        reject(new Error('Failed to load PDF.js'));
      };

      document.head.appendChild(script);
    });
  };

  // Method 2: Robust binary parsing
  const countPagesRobust = (uint8Array: Uint8Array): number => {
    try {
      const decoder = new TextDecoder('utf-8', { fatal: false });

      // For performance, sample different parts of the file
      const fileSize = uint8Array.length;
      let samples = [];

      // Sample beginning (first 100KB)
      samples.push(uint8Array.slice(0, Math.min(100000, fileSize)));

      // Sample middle (50KB around middle)
      if (fileSize > 200000) {
        const middle = Math.floor(fileSize / 2);
        samples.push(uint8Array.slice(middle - 25000, middle + 25000));
      }

      // Sample end (last 100KB)
      if (fileSize > 100000) {
        samples.push(uint8Array.slice(-100000));
      }

      // Try each sample
      for (const sample of samples) {
        const pdfString = decoder.decode(sample);

        // Method A: Look for page count in trailer
        const countMatch = pdfString.match(/\/Count\s+(\d+)/);
        if (countMatch) {
          const count = parseInt(countMatch[1], 10);
          if (count > 0 && count < 10000) {
            console.log('Found page count in trailer:', count);
            return count;
          }
        }

        // Method B: Count /Type /Page
        const pageMatches = pdfString.match(/\/Type\s*\/Page\b/g);
        if (pageMatches) {
          console.log('Found pages via Type/Page:', pageMatches.length);
          return pageMatches.length;
        }

        // Method C: Count /Parent references
        const parentMatches = pdfString.match(/\/Parent\s+\d+\s+\d+\s+R/g);
        if (parentMatches) {
          console.log('Found pages via Parent refs:', parentMatches.length);
          return parentMatches.length;
        }

      }

      // Method E: Estimate based on file size if all else fails
      // Average PDF page is about 50KB, so estimate pages
      const estimatedPages = Math.max(1, Math.floor(fileSize / 50000));
      console.log('Estimated pages from file size:', estimatedPages);
      return estimatedPages;

    } catch (error) {
      console.error('Error in robust counting:', error);
      return 1;
    }
  };

  // Generate mock QR code
  const generateQRCode = async () => {
    if (!pdfFile || price === 0) return;

    setIsProcessing(true);

    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Generate payment data
      const paymentData = {
        amount: price,
        currency: 'USD',
        reference: `PDF-${Date.now()}`,
        description: `PDF Processing: ${pdfFile.name}`,
        pages: pageCount,
        timestamp: new Date().toISOString()
      };

      // Create QR code data as JSON string
      const qrData = JSON.stringify(paymentData);
      setQrCodeData(qrData);
      setPaymentStatus('pending');

      // Simulate payment check
      setTimeout(() => {
        setPaymentStatus('completed');
      }, 5000);

    } catch (error) {
      console.error('Error generating QR code:', error);
      alert('Error generating payment QR code');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="container mx-auto p-4 md:p-6 max-w-4xl">
      <div className="text-2xl md:text-3xl font-bold mb-6 text-center text-gray-800 dark:text-gray-100">
        PDF Processing & Payment via Xendit
      </div>
      <TwH3 text={`Ahlan Wa Sahlan, Mattoo`} />

      {/* Upload Section - Same as before */}
      <div className="flex flex-col md:flex-row gap-6 mb-8">
        {/* Upload Box */}
        <div className="flex-1 p-6 rounded-xl border-2 border-dashed border-cyan-400/50 bg-linear-to-br from-cyan-50 to-white dark:from-cyan-900/10 dark:to-gray-900/20 flex flex-col items-center justify-center min-h-[200px] transition-all hover:border-cyan-400 hover:shadow-lg">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            onChange={handleFileUpload}
            className="hidden"
            id="pdf-upload"
            disabled={isProcessing}
          />
          <label
            htmlFor="pdf-upload"
            className={`cursor-pointer flex flex-col items-center justify-center w-full h-full text-center ${isProcessing ? 'opacity-70' : ''}`}
          >
            <div className="text-5xl mb-4">📄</div>
            <p className="text-lg font-semibold mb-2 text-gray-700 dark:text-gray-300">
              {isProcessing ? 'Processing PDF...' : pdfFile ? '✓ PDF File Selected' : 'Upload Your PDF File'}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              {isProcessing ? 'Counting pages...' : pdfFile
                ? pdfFile.name
                : 'Click or drag & drop PDF file here'
              }
            </p>
            <div className={`px-4 py-2 ${isProcessing ? 'bg-gray-400' : 'bg-cyan-500 hover:bg-cyan-600'} text-white rounded-lg text-sm font-medium transition-colors`}>
              {isProcessing ? 'Processing...' : pdfFile ? 'Change File' : 'Browse Files'}
            </div>
            <p className="text-xs text-gray-500 mt-3">
              {isProcessing ? 'Analyzing PDF structure...' : 'Supported format: PDF • Max size: 20MB'}
            </p>
          </label>
        </div>

        {/* Processing Info Section */}
        <div className="flex-1 p-6 rounded-xl bg-linear-to-br from-cyan-400/10 to-blue-400/10 dark:from-cyan-900/20 dark:to-blue-900/20 border border-cyan-400/30 shadow-sm">
          {isProcessing && paymentStatus === 'initiating' ? (
            <div className="flex flex-col items-center justify-center h-full py-8">
              <div className="relative">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-cyan-500">💳</div>
                </div>
              </div>
              <p className="mt-4 text-gray-600 dark:text-gray-400">Creating payment request...</p>
              <p className="text-xs text-gray-500 mt-2">
                Connecting to Xendit payment gateway...
              </p>
            </div>
          ) : isProcessing ? (
            <div className="flex flex-col items-center justify-center h-full py-8">
              <div className="relative">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-cyan-500">⌛</div>
                </div>
              </div>
              <p className="mt-4 text-gray-600 dark:text-gray-400">Processing PDF...</p>
            </div>
          ) : pageCount > 0 ? (
            <div className="space-y-6">
              <div className="text-center">
                <h3 className="text-xl font-bold mb-4 text-gray-800 dark:text-gray-100">
                  PDF Details
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center p-2 bg-white/50 dark:bg-gray-800/50 rounded-lg">
                    <span className="font-medium">File:</span>
                    <span className="text-sm truncate max-w-[200px]" title={pdfFile?.name}>
                      {pdfFile?.name}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-2 bg-white/50 dark:bg-gray-800/50 rounded-lg">
                    <span className="font-medium">Pages:</span>
                    <span className="text-lg font-bold text-cyan-600">{pageCount}</span>
                  </div>

                  <div className="flex justify-between items-center p-2 bg-white/50 dark:bg-gray-800/50 rounded-lg">
                    <span className="font-medium">Price per Page:</span>
                    <span>{formatCurrency(PRICE_PER_PAGE)}</span>
                  </div>

                  <div className="flex justify-between items-center p-3 bg-linear-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-400/30 rounded-lg">
                    <span className="font-bold text-lg">Total Price:</span>
                    <span className="text-2xl font-bold text-cyan-600">
                      {formatCurrency(price)}
                    </span>
                  </div>
                </div>
              </div>

              {!qrCodeData && paymentStatus !== 'pending' && (
                <button
                  onClick={generateXenditQRCode}
                  disabled={isProcessing}
                  className="w-full bg-linear-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white py-3 px-4 rounded-lg font-semibold transition-all hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <span className="flex items-center justify-center">
                      <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                      Generating...
                    </span>
                  ) : (
                    'Pay with Xendit QR'
                  )}
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full py-8 text-center">
              <div className="text-4xl mb-4 text-gray-400">📋</div>
              <p className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
                Ready for Processing
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Upload a PDF file to see detailed information
              </p>
              <div className="mt-4 text-xs text-gray-400">
                <div>✓ Count pages accurately</div>
                <div>✓ Calculate pricing</div>
                <div>✓ Xendit QR Payment</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Xendit QR Code Section */}
      {qrCodeData && xenditResponse && (
        <div className="mt-8 p-6 md:p-8 rounded-2xl bg-white dark:bg-gray-800 border border-cyan-400/30 shadow-xl">
          <div className="text-center mb-6">
            <h3 className="text-2xl md:text-3xl font-bold mb-3 text-gray-800 dark:text-gray-100">
              Xendit QR Payment
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-2">
              Total amount: <strong className="text-cyan-600 text-xl">{formatCurrency(price)}</strong>
            </p>
            <div className="flex flex-col md:flex-row items-center justify-center gap-4 mb-4">
              <div className="inline-flex items-center px-4 py-2 rounded-full bg-cyan-100 dark:bg-cyan-900/30 text-cyan-800 dark:text-cyan-300 text-sm font-medium">
                <span className="w-2 h-2 rounded-full bg-cyan-500 mr-2 animate-pulse"></span>
                Reference ID: {xenditResponse.reference_id}
              </div>
              {xenditResponse.expires_at && (
                <div className="inline-flex items-center px-4 py-2 rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300 text-sm font-medium">
                  ⏰ Expires in: {formatExpiryTime(xenditResponse.expires_at)}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center space-y-8">
            {/* QR Code Container */}
            <div className="relative p-6 bg-white rounded-2xl border-2 border-dashed border-cyan-200 shadow-inner">
              <QRCode
                value={qrCodeData}
                size={220}
                level="H"
                bgColor="#ffffff"
                fgColor="#000000"
                className="rounded-lg"
              />
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-cyan-500 text-white px-4 py-1 rounded-full text-sm font-medium">
                SCAN WITH XENDIT APP
              </div>
            </div>

            {/* Alternative QR Code Image */}
            {xenditResponse.qr_code_url && (
              <div className="text-center">
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Or use direct QR image:</p>
                <a
                  href={xenditResponse.qr_code_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-600 hover:text-cyan-700 text-sm"
                >
                  View QR Code Image →
                </a>
              </div>
            )}

            {/* Payment Status */}
            <div className="text-center space-y-4">
              <div className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-semibold ${paymentStatus === 'completed'
                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                : paymentStatus === 'failed' || paymentStatus === 'expired'
                  ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                  : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300 animate-pulse'
                }`}>
                <span className={`w-2 h-2 rounded-full mr-2 ${paymentStatus === 'completed' ? 'bg-green-500' :
                  paymentStatus === 'failed' || paymentStatus === 'expired' ? 'bg-red-500' :
                    'bg-yellow-500'
                  }`}></span>
                Payment Status: {paymentStatus.toUpperCase()}
              </div>

              {paymentStatus === 'pending' && (
                <div className="text-sm text-gray-500 space-y-1">
                  <p>1. Open Xendit or your banking app</p>
                  <p>2. Scan the QR code above</p>
                  <p>3. Confirm the payment of {formatCurrency(price)}</p>
                  <p>4. Wait for automatic confirmation</p>
                </div>
              )}

              {paymentStatus === 'completed' && paymentDetails && (
                <div className="text-sm text-green-600 dark:text-green-400 space-y-1">
                  <p>✓ Payment successful! Your PDF is being processed.</p>
                  <p className="text-xs">Paid at: {new Date(paymentDetails.paid_at).toLocaleString()}</p>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 mt-6 w-full max-w-md">
              <button
                onClick={resetForm}
                className="flex-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-300 py-3 px-6 rounded-lg font-medium transition-colors border border-gray-300 dark:border-gray-600 flex items-center justify-center"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Process Another PDF
              </button>

              {paymentStatus === 'completed' && (
                <button
                  onClick={() => {
                    // Download processed PDF
                    alert('Downloading processed PDF...');
                    // Implement your download logic here
                  }}
                  className="flex-1 bg-green-500 hover:bg-green-600 text-white py-3 px-6 rounded-lg font-medium transition-colors flex items-center justify-center"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download Processed PDF
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}