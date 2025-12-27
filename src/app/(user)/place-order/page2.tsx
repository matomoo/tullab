'use client';

import { useState, useRef, useEffect } from 'react';
import QRCode from 'react-qr-code';
import * as pdfjsLib from 'pdfjs-dist';

export default function PDFProcessingPage() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [price, setPrice] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string>('idle');
  const [pdfjsInitialized, setPdfjsInitialized] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const PRICE_PER_PAGE = 100;

  // Initialize PDF.js worker
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Use the correct worker path
      pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
      setPdfjsInitialized(true);
      console.log('PDF.js worker initialized');
    }
  }, []);

  // Handle PDF file upload with pdf.js
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert('Please upload a PDF file');
      return;
    }

    // Check file size (limit to 10MB for performance)
    if (file.size > 10 * 1024 * 1024) {
      alert('File size too large. Please upload PDF smaller than 10MB.');
      return;
    }

    setPdfFile(file);
    setIsProcessing(true);
    setPageCount(0);
    setPrice(0);

    try {
      if (!pdfjsInitialized) {
        throw new Error('PDF.js not initialized yet');
      }

      const arrayBuffer = await file.arrayBuffer();

      // Use pdf.js for accurate page counting
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });

      loadingTask.promise
        .then((pdf) => {
          const pageCount = pdf.numPages;
          console.log('PDF.js page count:', pageCount);
          setPageCount(pageCount);
          setPrice(pageCount * PRICE_PER_PAGE);
          setIsProcessing(false);
        })
        .catch((error) => {
          console.error('PDF.js loading error:', error);
          // Fallback to simple method if pdf.js fails
          fallbackPageCount(arrayBuffer);
        });

    } catch (error) {
      console.error('Error processing PDF:', error);
      alert('Error processing PDF file. Please try another file.');
      setIsProcessing(false);
    }
  };

  // Fallback method if pdf.js fails
  const fallbackPageCount = async (arrayBuffer: ArrayBuffer) => {
    try {
      const uint8Array = new Uint8Array(arrayBuffer);
      const pageCount = countPagesSimple(uint8Array);
      console.log('Fallback page count:', pageCount);
      setPageCount(pageCount);
      setPrice(pageCount * PRICE_PER_PAGE);
    } catch (fallbackError) {
      console.error('Fallback method also failed:', fallbackError);
      setPageCount(1);
      setPrice(1 * PRICE_PER_PAGE);
    } finally {
      setIsProcessing(false);
    }
  };

  // Simple page counting function (fallback)
  const countPagesSimple = (uint8Array: Uint8Array): number => {
    try {
      const decoder = new TextDecoder('utf-8');
      const chunkSize = Math.min(uint8Array.length, 200000); // 200KB
      const pdfString = decoder.decode(uint8Array.slice(0, chunkSize));

      // Method 1: Count /Type /Page occurrences
      const pageMatches = pdfString.match(/\/Type\s*\/Page[\s\>]/g);
      if (pageMatches && pageMatches.length > 0) {
        console.log('Simple method - Page count:', pageMatches.length);
        return pageMatches.length;
      }

      // Method 2: Count /Parent references
      const parentMatches = pdfString.match(/\/Parent\s+\d+\s+\d+\s+R/g);
      if (parentMatches && parentMatches.length > 0) {
        console.log('Simple method - Parent count:', parentMatches.length);
        return parentMatches.length;
      }

      // Method 3: Look for /Count in pages tree
      const countMatches = pdfString.match(/\/Count\s+(\d+)/g);
      if (countMatches) {
        let maxCount = 0;
        countMatches.forEach(match => {
          const countMatch = match.match(/\d+/);
          if (countMatch) {
            const count = parseInt(countMatch[0], 10);
            if (count > maxCount && count < 1000) {
              maxCount = count;
            }
          }
        });
        if (maxCount > 0) {
          console.log('Simple method - Count found:', maxCount);
          return maxCount;
        }
      }

      return 1; // Default minimum
    } catch (error) {
      console.error('Error in simple page counting:', error);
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

  // Alternative: Generate Xendit QR code
  const generateXenditQRCode = async () => {
    if (!pdfFile || price === 0) return;

    setIsProcessing(true);
    try {
      // Note: This requires backend API implementation
      const response = await fetch('/api/xendit/create-qr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: price,
          referenceId: `pdf-${Date.now()}`,
          currency: 'IDR', // Or your preferred currency
          description: `PDF Processing: ${pdfFile.name} (${pageCount} pages)`,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create QR code');
      }

      const data = await response.json();
      setQrCodeData(data.qr_string || data.qr_code_url);
      setPaymentStatus('pending');

    } catch (error) {
      console.error('Error generating QR code:', error);
      alert('Error generating payment QR code');
    } finally {
      setIsProcessing(false);
    }
  };

  const resetForm = () => {
    setPdfFile(null);
    setPageCount(0);
    setPrice(0);
    setQrCodeData(null);
    setPaymentStatus('idle');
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

  return (
    <div className="container mx-auto p-4 md:p-6 max-w-4xl">
      <h1 className="text-2xl md:text-3xl font-bold mb-6 text-center text-gray-800 dark:text-gray-100">
        PDF Processing & Payment
      </h1>

      {/* Upload Section */}
      <div className="flex flex-col md:flex-row gap-6 mb-8">
        {/* Upload Box */}
        <div className="flex-1 p-6 rounded-xl border-2 border-dashed border-cyan-400/50 bg-gradient-to-br from-cyan-50 to-white dark:from-cyan-900/10 dark:to-gray-900/20 flex flex-col items-center justify-center min-h-[200px] transition-all hover:border-cyan-400 hover:shadow-lg">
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
              {!pdfjsInitialized ? 'Initializing PDF engine...' : 'Supported format: PDF • Max size: 10MB'}
            </p>
          </label>
        </div>

        {/* Processing Info Section */}
        <div className="flex-1 p-6 rounded-xl bg-gradient-to-br from-cyan-400/10 to-blue-400/10 dark:from-cyan-900/20 dark:to-blue-900/20 border border-cyan-400/30 shadow-sm">
          {isProcessing ? (
            <div className="flex flex-col items-center justify-center h-full py-8">
              <div className="relative">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-cyan-500">⌛</div>
                </div>
              </div>
              <p className="mt-4 text-gray-600 dark:text-gray-400">Processing PDF...</p>
              <p className="text-xs text-gray-500 mt-2">
                {!pdfjsInitialized ? 'Loading PDF engine...' : 'Counting pages with PDF.js'}
              </p>
              {pdfFile && (
                <p className="text-xs text-cyan-600 mt-1">
                  File: {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              )}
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

                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-400/30 rounded-lg">
                    <span className="font-bold text-lg">Total Price:</span>
                    <span className="text-2xl font-bold text-cyan-600">
                      {formatCurrency(price)}
                    </span>
                  </div>
                </div>
              </div>

              {!qrCodeData && (
                <button
                  onClick={generateQRCode}
                  disabled={isProcessing}
                  className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white py-3 px-4 rounded-lg font-semibold transition-all hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <span className="flex items-center justify-center">
                      <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                      Generating...
                    </span>
                  ) : (
                    'Generate Payment QR Code'
                  )}
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full py-8 text-center">
              <div className="text-4xl mb-4 text-gray-400">📋</div>
              <p className="text-lg font-semibold mb-2 text-gray-600 dark:text-gray-400">
                {!pdfjsInitialized ? 'Loading PDF Engine...' : 'Ready for Processing'}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {!pdfjsInitialized ? 'Please wait while we initialize...' : 'Upload a PDF file to see detailed information'}
              </p>
              <div className="mt-4 text-xs text-gray-400">
                {pdfjsInitialized && (
                  <>
                    <div>✓ Count pages accurately with PDF.js</div>
                    <div>✓ Calculate pricing</div>
                    <div>✓ Generate payment QR code</div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* QR Code Section */}
      {qrCodeData && (
        <div className="mt-8 p-6 md:p-8 rounded-2xl bg-white dark:bg-gray-800 border border-cyan-400/30 shadow-xl">
          <div className="text-center mb-6">
            <h3 className="text-2xl md:text-3xl font-bold mb-3 text-gray-800 dark:text-gray-100">
              Scan to Pay
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-2">
              Total amount: <strong className="text-cyan-600 text-xl">{formatCurrency(price)}</strong>
            </p>
            <div className="inline-flex items-center px-4 py-2 rounded-full bg-cyan-100 dark:bg-cyan-900/30 text-cyan-800 dark:text-cyan-300 text-sm font-medium">
              <span className="w-2 h-2 rounded-full bg-cyan-500 mr-2 animate-pulse"></span>
              Order ID: PDF-{Date.now().toString().slice(-8)}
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
                SCAN ME
              </div>
            </div>

            {/* Payment Status */}
            <div className="text-center space-y-3">
              <div className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-semibold ${paymentStatus === 'completed'
                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                : paymentStatus === 'failed'
                  ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                  : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300 animate-pulse'
                }`}>
                <span className={`w-2 h-2 rounded-full mr-2 ${paymentStatus === 'completed' ? 'bg-green-500' :
                  paymentStatus === 'failed' ? 'bg-red-500' :
                    'bg-yellow-500'
                  }`}></span>
                Payment Status: {paymentStatus.toUpperCase()}
              </div>

              {paymentStatus === 'pending' && (
                <div className="text-sm text-gray-500 space-y-1">
                  <p>1. Scan the QR code with your payment app</p>
                  <p>2. Confirm the payment amount</p>
                  <p>3. Wait for automatic confirmation</p>
                </div>
              )}

              {paymentStatus === 'completed' && (
                <div className="text-sm text-green-600 dark:text-green-400">
                  ✓ Payment successful! Your PDF has been processed.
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

              <button
                onClick={() => window.print()}
                className="flex-1 bg-gradient-to-r from-cyan-50 to-blue-50 hover:from-cyan-100 hover:to-blue-100 dark:from-cyan-900/20 dark:to-blue-900/20 text-cyan-700 dark:text-cyan-300 py-3 px-6 rounded-lg font-medium transition-colors border border-cyan-200 dark:border-cyan-700 flex items-center justify-center"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}