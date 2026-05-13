"use client"

import { useState, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Upload, FileSpreadsheet, CheckCircle2, XCircle, Clock } from "lucide-react"
import { useEffect } from "react"

interface UploadLog {
  id: number
  filename: string
  marketplace: string
  rowsTotal: number
  rowsSuccess: number
  rowsError: number
  errorLog: string | null
  uploadedAt: string
}

interface UploadResult {
  success: number
  error: number
  total: number
  errors?: string[]
}

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<UploadResult | null>(null)
  const [importResult, setImportResult] = useState<Record<string, unknown> | null>(null)
  const [logs, setLogs] = useState<UploadLog[]>([])
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const fetchLogs = () => {
    fetch("/api/upload").then((r) => r.json()).then(setLogs).catch(() => {})
  }

  useEffect(() => { fetchLogs() }, [])

  const handleUpload = async () => {
    if (!file) return
    setUploading(true)
    setResult(null)

    const formData = new FormData()
    formData.append("file", file)
    formData.append("sheet", "Rekap")

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData })
      const data = await res.json()
      setResult(data)
      fetchLogs()
    } catch {
      setResult({ success: 0, error: 1, total: 1, errors: ["Gagal menghubungi server"] })
    } finally {
      setUploading(false)
    }
  }

  const handleImportLocal = async () => {
    setImporting(true)
    setImportResult(null)
    try {
      const res = await fetch("/api/import-local", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
      const data = await res.json()
      setImportResult(data)
    } catch (e) {
      setImportResult({ error: String(e) })
    } finally {
      setImporting(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped && dropped.name.endsWith(".xlsx")) setFile(dropped)
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload Data</h1>
        <p className="text-gray-500 text-sm mt-1">Upload file Excel harian dari marketplace</p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Upload File Excel</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Import data existing */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm font-semibold text-green-800 mb-2">Import Data Existing (Pertama Kali)</p>
            <p className="text-xs text-green-700 mb-3">
              Klik tombol ini untuk import file Excel yang sudah ada di folder project secara otomatis.
            </p>
            <Button
              variant="outline"
              className="border-green-400 text-green-700 hover:bg-green-100"
              onClick={handleImportLocal}
              disabled={importing}
            >
              {importing ? "Sedang import..." : "Import File Excel Existing"}
            </Button>
            {importResult && (
              <pre className="mt-3 text-xs bg-white border rounded p-2 overflow-auto max-h-40">
                {JSON.stringify(importResult, null, 2)}
              </pre>
            )}
          </div>

          {/* Petunjuk */}
          <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-blue-800 space-y-1">
            <p className="font-semibold">Upload File Baru:</p>
            <ol className="list-decimal list-inside space-y-1 text-blue-700">
              <li>Gunakan file Excel bulanan kamu (misal: <strong>Penjualan 523 - full 2026-05.xlsx</strong>)</li>
              <li>Sistem akan membaca sheet <strong>Rekap</strong> secara otomatis</li>
              <li>Data lama tidak akan terduplikat (upsert berdasarkan No Transaksi)</li>
            </ol>
          </div>

          {/* Drop zone */}
          <div
            className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
              dragging ? "border-blue-400 bg-blue-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <FileSpreadsheet className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            {file ? (
              <div>
                <p className="font-medium text-gray-700">{file.name}</p>
                <p className="text-sm text-gray-400 mt-1">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
            ) : (
              <div>
                <p className="text-gray-600 font-medium">Klik atau drag & drop file Excel di sini</p>
                <p className="text-sm text-gray-400 mt-1">Format: .xlsx</p>
              </div>
            )}
          </div>

          <Button onClick={handleUpload} disabled={!file || uploading} className="w-full">
            <Upload className="w-4 h-4 mr-2" />
            {uploading ? "Sedang memproses..." : "Upload & Import"}
          </Button>

          {/* Hasil upload */}
          {result && (
            <div
              className={`rounded-lg p-4 border ${
                result.error === 0
                  ? "bg-green-50 border-green-200"
                  : result.success === 0
                  ? "bg-red-50 border-red-200"
                  : "bg-yellow-50 border-yellow-200"
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                {result.error === 0 ? (
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-600" />
                )}
                <span className="font-semibold text-gray-800">Hasil Import</span>
              </div>
              <div className="text-sm space-y-1">
                <p>Total baris: <strong>{result.total}</strong></p>
                <p className="text-green-700">Berhasil: <strong>{result.success}</strong></p>
                {result.error > 0 && (
                  <p className="text-red-700">Gagal: <strong>{result.error}</strong></p>
                )}
              </div>
              {result.errors && result.errors.length > 0 && (
                <div className="mt-2 text-xs text-gray-500 bg-white rounded p-2 border max-h-32 overflow-auto font-mono">
                  {result.errors.map((e, i) => <div key={i}>{e}</div>)}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Riwayat upload */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Riwayat Upload</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">Belum ada riwayat upload</p>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div key={log.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-sm">
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-gray-400 shrink-0" />
                    <div>
                      <p className="font-medium text-gray-700 truncate max-w-48">{log.filename}</p>
                      <p className="text-gray-400 text-xs">{new Date(log.uploadedAt).toLocaleString("id-ID")}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="secondary">{log.rowsSuccess} berhasil</Badge>
                    {log.rowsError > 0 && (
                      <Badge variant="destructive">{log.rowsError} gagal</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
