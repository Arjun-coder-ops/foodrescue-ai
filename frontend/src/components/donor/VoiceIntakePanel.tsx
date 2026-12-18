import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Pause, Play, Sparkles, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { simulateVoiceAndAiExtraction } from "@/services/foodrescue-api";
import type { VoiceExtractionPreview } from "@/types";

const SAMPLE_VOICE_NOTE =
  "200 plates of biryani, cooked at 7 PM, vegetarian and non-vegetarian options, packed in 8 sealed gastro pans at Royal Orchid Banquet Alkapuri.";

export interface VoiceIntakePanelProps {
  readonly onApplyExtraction: (extracted: VoiceExtractionPreview) => void;
}

/**
 * Simulated voice-to-listing intake with live recording timer, playback preview,
 * typed fallback, and editable AI extraction output.
 */
export function VoiceIntakePanel({ onApplyExtraction }: VoiceIntakePanelProps) {
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [hasClip, setHasClip] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [transcript, setTranscript] = useState(SAMPLE_VOICE_NOTE);
  const [extracting, setExtracting] = useState(false);
  const [lastExtracted, setLastExtracted] =
    useState<VoiceExtractionPreview | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!recording) return undefined;
    const id = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setRecordSeconds(0);
    setHasClip(false);
    setRecording(true);
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: "audio/webm" });
          const nextUrl = URL.createObjectURL(blob);
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return nextUrl;
          });
          stream.getTracks().forEach((t) => t.stop());
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
      }
    } catch {
      // Fallback gracefully to simulated timer when microphone permission is unavailable
    }
  };

  const stopRecording = () => {
    setRecording(false);
    setHasClip(true);
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const togglePlayback = () => {
    if (audioRef.current && audioUrl) {
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        void audioRef.current.play();
        setPlaying(true);
      }
      return;
    }
    setPlaying((p) => !p);
  };

  const handleExtract = () => {
    setExtracting(true);
    window.setTimeout(() => {
      const result = simulateVoiceAndAiExtraction(transcript);
      setLastExtracted(result);
      setExtracting(false);
      onApplyExtraction(result);
    }, 350);
  };

  const formattedTime = `00:${String(recordSeconds).padStart(2, "0")}`;

  return (
    <Card>
      <CardHeader className="gap-2 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Mic className="h-4 w-4 text-forest" aria-hidden="true" />
            <span>Method 1: Voice Note &amp; Simulated AI Extraction</span>
          </CardTitle>
          <Badge variant="secondary">Simulated Transcribe + Bedrock</Badge>
        </div>
        <CardDescription>
          Record a voice note or type/edit a kitchen summary below, then run
          simulated AI extraction to populate the editable listing fields.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {!recording ? (
              <Button type="button" size="sm" onClick={startRecording}>
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start voice recording</span>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={stopRecording}
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Stop recording</span>
              </Button>
            )}

            {hasClip || audioUrl ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={togglePlayback}
              >
                {playing ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{playing ? "Pause clip" : "Play clip"}</span>
              </Button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={recording ? "warning" : "outline"} className="font-mono tabular-nums">
              {recording ? `Recording ${formattedTime}` : hasClip ? `Recorded ${formattedTime}` : "Ready (or use fallback text)"}
            </Badge>
          </div>
        </div>

        {audioUrl ? (
          <audio
            ref={audioRef}
            src={audioUrl}
            onEnded={() => setPlaying(false)}
            className="hidden"
          />
        ) : null}

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="voice-transcript-input"
              className="text-xs font-medium text-foreground"
            >
              Transcription preview / manual voice fallback
            </label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setTranscript(SAMPLE_VOICE_NOTE)}
            >
              Load Vadodara biryani sample
            </Button>
          </div>
          <Textarea
            id="voice-transcript-input"
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Describe food item, portions, veg/non-veg, prep time, and packaging..."
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            {lastExtracted
              ? `${lastExtracted.confidenceLabel} — verify fields below`
              : "Simulated parser populates food title, portions, weight, and storage."}
          </span>
          <Button
            type="button"
            variant="secondary"
            disabled={!transcript.trim() || extracting}
            onClick={handleExtract}
          >
            {extracting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{extracting ? "Extracting..." : "Extract Structured Details"}</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
