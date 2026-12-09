"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { ToastContainer, toast } from "react-toastify";

const PER_PAGE_OPTIONS = [12, 24, 48, 100];

function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 1) return [];

  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages = new Set([1, totalPages, currentPage]);

  if (currentPage > 1) pages.add(currentPage - 1);
  if (currentPage < totalPages) pages.add(currentPage + 1);

  if (currentPage <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }

  if (currentPage >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }

  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const result = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) {
      result.push("ellipsis");
    }
    result.push(page);
  });

  return result;
}

export default function PdfUpload() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [title, setTitle] = useState("");
  const [password, setPassword] = useState("");
  const [pageFormat, setPageFormat] = useState("");
  const [watermark, setWatermark] = useState(false);
  const [preparedFor, setPreparedFor] = useState("");
  const [flatten, setFlatten] = useState(false);
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);

  const [editIdx, setEditIdx] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPwd, setEditPwd] = useState("");
  const [editFormat, setEditFormat] = useState("");
  const [editWatermark, setEditWatermark] = useState(false);
  const [editPreparedFor, setEditPreparedFor] = useState("");
  const [editFlatten, setEditFlatten] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const editFileRef = useRef();

  const [searchText, setSearchText] = useState("");
  const [perPage, setPerPage] = useState(12);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchFiles = async () => {
    try {
      const res = await fetch("/api/flipbook");
      setFiles(await res.json());
    } catch {
      toast.error("Could not load files");
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, perPage]);

  // While a non-editable copy is being made, refresh the list now and then
  // so its status changes from "Processing" by itself.
  const anyProcessing = files.some((f) => f.protection === "processing");
  useEffect(() => {
    if (!anyProcessing) return undefined;
    const timer = setInterval(fetchFiles, 10000);
    return () => clearInterval(timer);
  }, [anyProcessing]);

  const handleUpload = async () => {
    if (!selectedFile || !title.trim())
      return toast.error("Select file & enter title");
    setUploading(true);
    const fd = new FormData();
    fd.append("pdf", selectedFile);
    fd.append("title", title);
    fd.append("password", password);
    fd.append("page_format", pageFormat);
    fd.append("watermark", watermark ? "1" : "0");
    fd.append("prepared_for", preparedFor);
    fd.append("flatten", flatten ? "1" : "0");
    try {
      const res = await fetch("/api/flipbook", { method: "POST", body: fd });
      const json = await res.json();
      if (res.ok) {
        toast.success(json.processing ? json.message : "Uploaded!");
        fetchFiles();
        setTitle("");
        setPassword("");
        setPageFormat("");
        setWatermark(false);
        setPreparedFor("");
        setFlatten(false);
        setSelectedFile(null);
      } else {
        toast.error(json.error || "Upload failed");
      }
    } catch {
      toast.error("Upload error");
    } finally {
      setUploading(false);
    }
  };

  const startEdit = (idx) => {
    const f = files[idx];
    setEditIdx(idx);
    setEditTitle(f.title);
    setEditPwd("");
    setEditFormat(f.page_format || "");
    setEditWatermark(Number(f.watermark) === 1);
    setEditPreparedFor(f.prepared_for || "");
    setEditFlatten(Number(f.flatten) === 1);
    setShowModal(true);
  };

  const handleEdit = async () => {
    const f = files[editIdx];
    const fd = new FormData();
    fd.append("id", f.id);
    fd.append("title", editTitle);
    fd.append("password", editPwd);
    fd.append("page_format", editFormat);
    fd.append("watermark", editWatermark ? "1" : "0");
    fd.append("prepared_for", editPreparedFor);
    fd.append("flatten", editFlatten ? "1" : "0");
    if (editFileRef.current.files[0])
      fd.append("pdf", editFileRef.current.files[0]);
    setUploading(true);
    try {
      const res = await fetch("/api/flipbook", { method: "PUT", body: fd });
      const json = await res.json();
      if (res.ok) {
        toast.success(json.processing ? json.message : "Updated!");
        fetchFiles();
        setShowModal(false);
        setEditIdx(null);
      } else toast.error(json.error || "Update failed");
    } catch {
      toast.error("Update error");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this file?")) return;
    try {
      const res = await fetch(`/api/flipbook?id=${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok) {
        toast.success("Deleted!");
        fetchFiles();
      } else toast.error(json.error || "Delete failed");
    } catch {
      toast.error("Delete error");
    }
  };

  const filteredFiles = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return files;
    return files.filter((f) => {
      const title = String(f?.title || "").toLowerCase();
      const fmt = String(f?.page_format || "").toLowerCase();
      const slug = String(f?.title_slug || "").toLowerCase();
      return title.includes(q) || fmt.includes(q) || slug.includes(q);
    });
  }, [files, searchText]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredFiles.length / perPage)
  );

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const paginatedFiles = useMemo(() => {
    const start = (currentPage - 1) * perPage;
    return filteredFiles.slice(start, start + perPage);
  }, [filteredFiles, currentPage, perPage]);

  const showingFrom =
    filteredFiles.length === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const showingTo = Math.min(currentPage * perPage, filteredFiles.length);

  return (
    <div className="container-fluid px-3 px-md-4 py-4">
      <ToastContainer />

      <div className="row g-4">
        <div className="col-12 col-lg-5 col-xl-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <h2 className="h4 mb-1">Upload Document</h2>
              <p className="text-muted small mb-3">
                Add a new flipbook PDF or PowerPoint document.
              </p>

              <label className="form-label small fw-semibold">Title</label>
              <input
                type="text"
                className="form-control mb-2"
                placeholder="Enter document title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <label className="form-label small fw-semibold">
                Password (optional)
              </label>
              <input
                type="password"
                className="form-control mb-2"
                placeholder="Set a viewer password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <label className="form-label small fw-semibold">
                Page Format
              </label>
              <select
                className="form-select mb-2"
                value={pageFormat}
                onChange={(e) => setPageFormat(e.target.value)}
              >
                <option value="">Select format</option>
                <option value="a4-portrait">A4 Portrait</option>
                <option value="a4-landscape">A4 Landscape</option>
              </select>

              <div className="form-check mb-2">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="upload-watermark"
                  checked={watermark}
                  onChange={(e) => setWatermark(e.target.checked)}
                />
                <label
                  className="form-check-label small fw-semibold"
                  htmlFor="upload-watermark"
                >
                  Add watermark
                </label>
              </div>
              {watermark && (
                <>
                  <label className="form-label small fw-semibold">
                    Prepared for
                  </label>
                  <input
                    type="text"
                    className="form-control mb-1"
                    placeholder="Client name, e.g. Praj Industries"
                    value={preparedFor}
                    onChange={(e) => setPreparedFor(e.target.value)}
                  />
                  <div className="form-text mb-2">
                    Printed faintly across every page of the flipbook and its
                    download. Leave blank for &quot;RACE Innovations ·
                    Confidential&quot;.
                  </div>
                </>
              )}

              <div className="form-check mb-1">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="upload-flatten"
                  checked={flatten}
                  onChange={(e) => setFlatten(e.target.checked)}
                />
                <label
                  className="form-check-label small fw-semibold"
                  htmlFor="upload-flatten"
                >
                  Make non-editable
                </label>
              </div>
              <div className="form-text mb-2">
                Turns every page into a picture, so text can&apos;t be copied
                or edited and the watermark can&apos;t be removed. The file gets
                bigger and takes a minute or two to prepare after upload.
              </div>

              <label className="form-label small fw-semibold">File</label>
              <input
                type="file"
                accept=".pdf,.ppt,.pptx,.pps,.ppsx"
                className="form-control mb-3"
                onChange={(e) => setSelectedFile(e.target.files[0])}
              />

              <button
                className="btn btn-primary w-100"
                onClick={handleUpload}
                disabled={uploading}
              >
                {uploading ? "Uploading…" : "Upload Document"}
              </button>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-7 col-xl-8">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <div>
                  <h3 className="h5 mb-1">Your Documents</h3>
                  <div className="text-muted small">
                    {filteredFiles.length} document
                    {filteredFiles.length === 1 ? "" : "s"}
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search by title or format…"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    style={{ maxWidth: "320px" }}
                  />
                  <select
                    className="form-select"
                    value={perPage}
                    onChange={(e) => setPerPage(Number(e.target.value))}
                    style={{ width: "auto" }}
                    aria-label="Rows per page"
                    title="Rows per page"
                  >
                    {PER_PAGE_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n} / page
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredFiles.length === 0 ? (
                <div className="text-center text-muted py-5 border rounded">
                  No documents found.
                </div>
              ) : (
                <>
                  <div className="table-responsive">
                    <table className="table align-middle">
                      <thead className="table-light">
                        <tr>
                          <th style={{ minWidth: "220px" }}>Title</th>
                          <th>Format</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedFiles.map((f) => {
                          const realIdx = files.findIndex(
                            (item) => item?.id === f?.id
                          );
                          return (
                            <tr key={f.id}>
                              <td>
                                <div className="fw-semibold">{f.title}</div>
                                {f.title_slug ? (
                                  <div className="text-muted small">
                                    {f.title_slug}
                                  </div>
                                ) : null}
                              </td>
                              <td>
                                <span className="badge bg-light text-dark border">
                                  {f.page_format || "—"}
                                </span>
                                {Number(f.watermark) === 1 ? (
                                  <span
                                    className="badge bg-info text-dark ms-1"
                                    title={
                                      f.prepared_for
                                        ? `Prepared for ${f.prepared_for}`
                                        : "RACE Innovations · Confidential"
                                    }
                                  >
                                    Watermarked
                                  </span>
                                ) : null}
                                {Number(f.flatten) === 1 && f.protection === "ready" ? (
                                  <span
                                    className="badge bg-dark ms-1"
                                    title="Pages are pictures: no text to copy or edit"
                                  >
                                    Non-editable
                                  </span>
                                ) : null}
                                {f.protection === "processing" ? (
                                  <span
                                    className="badge bg-warning text-dark ms-1"
                                    title="Making the protected copy; the flipbook goes live when it's ready"
                                  >
                                    Processing…
                                  </span>
                                ) : null}
                                {f.protection === "failed" ? (
                                  <span
                                    className="badge bg-danger ms-1"
                                    title="The protected copy couldn't be made. Open Edit and save again, or upload the file again."
                                  >
                                    Protection failed
                                  </span>
                                ) : null}
                              </td>
                              <td className="text-end">
                                <div className="d-inline-flex flex-wrap gap-2 justify-content-end">
                                  <Link
                                    href={`/reports/flipbook/${f.title_slug}`}
                                    className="btn btn-sm btn-success"
                                  >
                                    View
                                  </Link>
                                  <button
                                    className="btn btn-sm btn-warning"
                                    onClick={() => startEdit(realIdx)}
                                    disabled={realIdx < 0}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    className="btn btn-sm btn-danger"
                                    onClick={() => handleDelete(f.id)}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3">
                    <div className="text-muted small">
                      Showing {showingFrom} to {showingTo} of{" "}
                      {filteredFiles.length} document
                      {filteredFiles.length === 1 ? "" : "s"}
                    </div>

                    {totalPages > 1 && (
                      <div className="d-flex flex-wrap align-items-center gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() =>
                            setCurrentPage((p) => Math.max(1, p - 1))
                          }
                          disabled={currentPage <= 1}
                          aria-label="Previous page"
                        >
                          ‹
                        </button>

                        {getPaginationItems(currentPage, totalPages).map(
                          (item, idx) => {
                            if (typeof item === "string") {
                              return (
                                <span
                                  key={`${item}-${idx}`}
                                  className="px-2 text-muted"
                                >
                                  …
                                </span>
                              );
                            }
                            return (
                              <button
                                key={item}
                                type="button"
                                className={`btn btn-sm ${
                                  currentPage === item
                                    ? "btn-primary"
                                    : "btn-outline-secondary"
                                }`}
                                onClick={() => setCurrentPage(item)}
                                aria-current={
                                  currentPage === item ? "page" : undefined
                                }
                              >
                                {item}
                              </button>
                            );
                          }
                        )}

                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() =>
                            setCurrentPage((p) => Math.min(totalPages, p + 1))
                          }
                          disabled={currentPage >= totalPages}
                          aria-label="Next page"
                        >
                          ›
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered" role="document">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title">Edit Document</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                />
              </div>
              <div className="modal-body">
                <label className="form-label small fw-semibold">Title</label>
                <input
                  type="text"
                  className="form-control mb-2"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Title"
                />

                <label className="form-label small fw-semibold">
                  New password (optional)
                </label>
                <input
                  type="password"
                  className="form-control mb-2"
                  placeholder="Leave blank to keep existing"
                  onChange={(e) => setEditPwd(e.target.value)}
                />

                <label className="form-label small fw-semibold">
                  Page Format
                </label>
                <select
                  className="form-select mb-2"
                  value={editFormat}
                  onChange={(e) => setEditFormat(e.target.value)}
                >
                  <option value="">Select format</option>
                  <option value="a4-portrait">A4 Portrait</option>
                  <option value="a4-landscape">A4 Landscape</option>
                </select>

                <div className="form-check mb-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="edit-watermark"
                    checked={editWatermark}
                    onChange={(e) => setEditWatermark(e.target.checked)}
                  />
                  <label
                    className="form-check-label small fw-semibold"
                    htmlFor="edit-watermark"
                  >
                    Add watermark
                  </label>
                </div>
                {editWatermark && (
                  <>
                    <label className="form-label small fw-semibold">
                      Prepared for
                    </label>
                    <input
                      type="text"
                      className="form-control mb-1"
                      placeholder="Client name, e.g. Praj Industries"
                      value={editPreparedFor}
                      onChange={(e) => setEditPreparedFor(e.target.value)}
                    />
                    <div className="form-text mb-2">
                      Printed faintly across every page of the flipbook and its
                      download. Leave blank for &quot;RACE Innovations ·
                      Confidential&quot;.
                    </div>
                  </>
                )}

                <div className="form-check mb-1">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="edit-flatten"
                    checked={editFlatten}
                    onChange={(e) => setEditFlatten(e.target.checked)}
                  />
                  <label
                    className="form-check-label small fw-semibold"
                    htmlFor="edit-flatten"
                  >
                    Make non-editable
                  </label>
                </div>
                <div className="form-text mb-2">
                  Turns every page into a picture, so text can&apos;t be copied
                  or edited and the watermark can&apos;t be removed. The file gets
                  bigger and takes a minute or two to prepare after upload.
                </div>

                <label className="form-label small fw-semibold">
                  Replace file (optional)
                </label>
                <input
                  type="file"
                  ref={editFileRef}
                  accept=".pdf,.ppt,.pptx,.pps,.ppsx"
                  className="form-control mb-2"
                />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleEdit}
                  disabled={uploading}
                >
                  {uploading ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
