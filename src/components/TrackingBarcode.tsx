import React, { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { QRCodeSVG } from "qrcode.react";

interface TrackingBarcodeProps {
  value: string;
  height?: number;
  barWidth?: number;
  className?: string;
}

/**
 * Generates a real, scannable Code 128 linear barcode directly inside a React-managed SVG element.
 * Uses JsBarcode without innerHTML or dangerouslySetInnerHTML.
 */
export function TrackingBarcode({
  value,
  height = 44,
  barWidth = 1.6,
  className = "",
}: TrackingBarcodeProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const cleanValue = (value || "").trim();
    if (!svgRef.current || !cleanValue) return;
    try {
      JsBarcode(svgRef.current, cleanValue, {
        format: "CODE128",
        displayValue: false,
        height,
        width: barWidth,
        margin: 0,
        background: "#ffffff",
        lineColor: "#000000",
      });
    } catch {
      // Fallback: leave SVG empty if unsupported control characters are passed
    }
  }, [value, height, barWidth]);

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label={`Barcode for tracking number ${value}`}
      className={className}
    />
  );
}

interface TrackingQRCodeProps {
  value: string;
  size?: number;
  className?: string;
}

/**
 * Generates a crisp, scannable vector QR code from the shipment tracking number.
 */
export function TrackingQRCode({
  value,
  size = 64,
  className = "",
}: TrackingQRCodeProps) {
  return (
    <div className={`inline-flex items-center justify-center bg-white ${className}`}>
      <QRCodeSVG
        value={value || "SHIPPLIX"}
        size={size}
        level="M"
        includeMargin={false}
        bgColor="#FFFFFF"
        fgColor="#000000"
      />
    </div>
  );
}
