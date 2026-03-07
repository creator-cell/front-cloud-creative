"use client";

import { Plus, UploadCloud, X, Paperclip } from "lucide-react";
import { type ChangeEvent, useRef } from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFilesSelected: (files: File[]) => void;
  onFileRemove?: (fileId: string) => void;
  isDragActive?: boolean;
  isDisabled?: boolean;
  selectedFiles?: Array<{ id: string; name: string }>;
}

export const ChatInput = ({
  value,
  onChange,
  onKeyDown,
  onFilesSelected,
  onFileRemove,
  isDragActive,
  isDisabled,
  selectedFiles = []
}: ChatInputProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="relative">
      {selectedFiles.length > 0 && (
        <div className="flex flex-wrap gap-1 px-1 pb-1">
          {selectedFiles.map((file) => (
            <div
              key={file.id}
              className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 text-xs text-slate-600 rounded-full"
            >
              <span className="truncate max-w-[150px]">{file.name}</span>
              <button
                type="button"
                onClick={() => onFileRemove?.(file.id)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1 px-3 py-2 bg-white rounded-full border border-slate-300 shadow-sm focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-100 transition-all">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={cn(
                "flex-none rounded-full p-1 transition-colors",
                "text-slate-400 hover:bg-slate-100 hover:text-slate-600",
                isDisabled && "pointer-events-none opacity-50"
              )}
            >
              <Plus className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuItem onClick={handleFileSelect} className="gap-2">
              <Paperclip className="h-4 w-4" />
              <span>Add photos & files</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <textarea
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${e.target.scrollHeight}px`;
          }}
          onKeyDown={onKeyDown}
          placeholder="Ask anything"
          aria-label="Chat message"
          rows={1}
          className={cn(
            "flex-1 resize-none bg-transparent border-0 focus:outline-none focus-visible:ring-0 px-2 py-0 text-sm text-slate-900 placeholder:text-slate-400 leading-6 max-h-40 overflow-y-auto",
          )}
          disabled={isDisabled}
        />

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            const files = Array.from(e.target.files || []);
            onFilesSelected(files);
            e.target.value = "";
          }}
          accept=".pdf,.xlsx,.xls,.jpg,.jpeg,.png"
          disabled={isDisabled}
        />
      </div>

      {isDragActive && (
        <div className="absolute inset-0 flex items-center justify-center rounded-full bg-sky-50/90 border-2 border-dashed border-sky-500">
          <div className="text-center">
            <UploadCloud className="h-6 w-6 mx-auto text-sky-500" />
            <p className="mt-1 text-sm font-medium text-sky-600">Drop files to attach</p>
          </div>
        </div>
      )}
    </div>
  );
};