import { useState, useRef } from "react";
import { Upload, X, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useUpload } from "@/hooks/use-upload";

interface LogoUploaderProps {
  currentLogo?: string | null;
  onLogoChange: (logoUrl: string | null) => void;
  className?: string;
}

export function LogoUploader({ currentLogo, onLogoChange, className }: LogoUploaderProps) {
  const [preview, setPreview] = useState<string | null>(currentLogo || null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { uploadFile, isUploading, progress } = useUpload({
    onSuccess: (response) => {
      onLogoChange(response.objectPath);
    },
    onError: (error) => {
      console.error("Upload failed:", error);
    },
  });

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      await uploadFile(file);
    }
  };

  const handleRemove = () => {
    setPreview(null);
    onLogoChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <Card className={`p-6 ${className}`}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-foreground">Company Logo</h3>
          {preview && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRemove}
              data-testid="button-remove-logo"
            >
              <X className="h-4 w-4 mr-1" />
              Remove
            </Button>
          )}
        </div>

        {preview ? (
          <div className="relative aspect-video w-full max-w-[200px] rounded-md overflow-hidden border bg-muted flex items-center justify-center">
            <img
              src={preview.startsWith("data:") ? preview : preview}
              alt="Company logo"
              className="object-contain max-h-full max-w-full"
              data-testid="img-logo-preview"
            />
          </div>
        ) : (
          <div
            className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-md cursor-pointer hover-elevate transition-colors bg-muted/50"
            onClick={() => fileInputRef.current?.click()}
            data-testid="div-logo-dropzone"
          >
            {isUploading ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span className="text-sm text-muted-foreground">{progress}%</span>
              </div>
            ) : (
              <>
                <ImageIcon className="h-8 w-8 text-muted-foreground mb-2" />
                <span className="text-sm text-muted-foreground">Click to upload logo</span>
                <span className="text-xs text-muted-foreground mt-1">PNG, JPG up to 5MB</span>
              </>
            )}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
          data-testid="input-logo-file"
        />

        {!preview && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="w-full"
            data-testid="button-upload-logo"
          >
            <Upload className="h-4 w-4 mr-2" />
            Upload Logo
          </Button>
        )}
      </div>
    </Card>
  );
}
