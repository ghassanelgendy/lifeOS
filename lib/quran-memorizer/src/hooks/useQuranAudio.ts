import { useState, useEffect, useRef, useCallback } from 'react';
import type { Reciter, RepeatSettings } from '../types/quran';
import { getAyahAudioUrl } from '../services/quranApi';

interface UseQuranAudioProps {
  reciter: Reciter;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  initialAyahIndex?: number;
  repeatSettings: RepeatSettings;
  onAyahChange?: (ayahNumber: number) => void;
}

export function useQuranAudio({
  reciter,
  surahNumber,
  startAyah,
  endAyah,
  initialAyahIndex,
  repeatSettings,
  onAyahChange,
}: UseQuranAudioProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(initialAyahIndex ?? startAyah);
  const [currentVerseRepeat, setCurrentVerseRepeat] = useState(1);
  const [currentRangeLoop, setCurrentRangeLoop] = useState(1);
  const [isDelaying, setIsDelaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  // True from the first play until stop or the end of the range, including while paused.
  const [sessionActive, setSessionActive] = useState(false);

  const verseRepeatRef = useRef(1);
  const rangeLoopRef = useRef(1);
  const currentAyahRef = useRef(initialAyahIndex ?? startAyah);
  const repeatSettingsRef = useRef(repeatSettings);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cumulativePhaseRef = useRef<'verse_repeat' | 'recite_pause' | 'review_chain'>('verse_repeat');
  const targetChainVerseRef = useRef<number>(initialAyahIndex ?? startAyah);

  const isPlayingRef = useRef(false);
  // Playback callbacks outlive the render that created them, so they read the selection from here.
  const latestRef = useRef({ reciter, surahNumber, startAyah, endAyah, playbackRate, onAyahChange });
  latestRef.current = { reciter, surahNumber, startAyah, endAyah, playbackRate, onAyahChange };
  const playAyahTrackRef = useRef<(ayahNum: number) => void>(() => {});
  const rangeRef = useRef({ surahNumber, startAyah, endAyah });

  const setPlaying = useCallback((playing: boolean) => {
    isPlayingRef.current = playing;
    setIsPlaying(playing);
    if (playing) setSessionActive(true);
  }, []);

  const clearDelay = () => {
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    delayTimerRef.current = null;
    setIsDelaying(false);
  };

  const finish = useCallback(() => {
    setPlaying(false);
    setSessionActive(false);
  }, [setPlaying]);

  // Sync refs when settings or selections change
  useEffect(() => {
    repeatSettingsRef.current = repeatSettings;
  }, [repeatSettings]);

  // A new surah, or a range that no longer contains the current ayah, restarts at the range start.
  useEffect(() => {
    const previous = rangeRef.current;
    rangeRef.current = { surahNumber, startAyah, endAyah };
    const surahChanged = previous.surahNumber !== surahNumber;
    const rangeChanged = previous.startAyah !== startAyah || previous.endAyah !== endAyah;
    if (!surahChanged && !rangeChanged) return;
    const current = currentAyahRef.current;
    if (!surahChanged && current >= startAyah && current <= endAyah) return;
    currentAyahRef.current = startAyah;
    verseRepeatRef.current = 1;
    rangeLoopRef.current = 1;
    cumulativePhaseRef.current = 'verse_repeat';
    setCurrentAyahIndex(startAyah);
    setCurrentVerseRepeat(1);
    setCurrentRangeLoop(1);
    if (isPlayingRef.current) {
      clearDelay();
      playAyahTrackRef.current(startAyah);
    }
  }, [surahNumber, startAyah, endAyah]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (delayTimerRef.current) {
        clearTimeout(delayTimerRef.current);
      }
    };
  }, []);

  const playAyahTrack = useCallback(
    (ayahNum: number) => {
      const { reciter, surahNumber, playbackRate, onAyahChange } = latestRef.current;
      // One element for the whole session: phones refuse to start a new one in the background.
      const audio = audioRef.current ?? new Audio();
      audio.pause();
      audio.src = getAyahAudioUrl(reciter.subfolder, surahNumber, ayahNum);
      audio.playbackRate = playbackRate;
      audioRef.current = audio;
      currentAyahRef.current = ayahNum;

      if (onAyahChange) {
        onAyahChange(ayahNum);
      }

      audio.play().catch((err) => {
        // Aborted: another ayah replaced this one before it started.
        if (err?.name === 'AbortError') return;
        console.warn('Playback error or interrupted:', err);
        setPlaying(false);
      });

      audio.onended = () => {
        const settings = repeatSettingsRef.current;
        const { startAyah, endAyah } = latestRef.current;
        const playAyahTrack = playAyahTrackRef.current;

        // --- CUMULATIVE MEMORIZATION METHOD ---
        // (Method: 3x verse -> recitation pause -> chain review from startAyah to current verse -> next verse)
        if (settings.cumulativeMemorizationMode) {
          if (cumulativePhaseRef.current === 'verse_repeat') {
            const targetRepeats = settings.verseRepeats > 1 ? settings.verseRepeats : 3;
            if (verseRepeatRef.current < targetRepeats) {
              verseRepeatRef.current += 1;
              setCurrentVerseRepeat(verseRepeatRef.current);
              playAyahTrack(ayahNum);
              return;
            } else {
              // Finished 3x repeats for this new verse!
              verseRepeatRef.current = 1;
              setCurrentVerseRepeat(1);
              cumulativePhaseRef.current = 'recite_pause';

              // Pause for user to recite with closed eyes (e.g. 4 seconds)
              setIsDelaying(true);
              const pauseSec = Math.max(3, settings.delaySeconds || 4);
              delayTimerRef.current = setTimeout(() => {
                setIsDelaying(false);
                if (ayahNum > startAyah) {
                  // Chain review from startAyah up to this ayah
                  cumulativePhaseRef.current = 'review_chain';
                  targetChainVerseRef.current = ayahNum;
                  currentAyahRef.current = startAyah;
                  setCurrentAyahIndex(startAyah);
                  playAyahTrack(startAyah);
                } else {
                  // If on first ayah, advance immediately to next verse
                  cumulativePhaseRef.current = 'verse_repeat';
                  if (ayahNum < endAyah) {
                    const next = ayahNum + 1;
                    currentAyahRef.current = next;
                    setCurrentAyahIndex(next);
                    playAyahTrack(next);
                  } else {
                    finish();
                  }
                }
              }, pauseSec * 1000);
              return;
            }
          } else if (cumulativePhaseRef.current === 'review_chain') {
            // Playing consecutive chain from startAyah to targetChainVerse
            if (ayahNum < targetChainVerseRef.current) {
              const nextInChain = ayahNum + 1;
              currentAyahRef.current = nextInChain;
              setCurrentAyahIndex(nextInChain);
              playAyahTrack(nextInChain);
              return;
            } else {
              // Finished chain review! Advance to the next fresh ayah
              const target = targetChainVerseRef.current;
              cumulativePhaseRef.current = 'verse_repeat';
              if (target < endAyah) {
                const nextFreshAyah = target + 1;
                targetChainVerseRef.current = nextFreshAyah;
                currentAyahRef.current = nextFreshAyah;
                setCurrentAyahIndex(nextFreshAyah);
                playAyahTrack(nextFreshAyah);
                return;
              } else {
                finish();
                return;
              }
            }
          }
        }

        // --- STANDARD REPEAT MODE ---
        if (verseRepeatRef.current < settings.verseRepeats) {
          verseRepeatRef.current += 1;
          setCurrentVerseRepeat(verseRepeatRef.current);

          if (settings.delaySeconds > 0) {
            setIsDelaying(true);
            delayTimerRef.current = setTimeout(() => {
              setIsDelaying(false);
              playAyahTrack(ayahNum);
            }, settings.delaySeconds * 1000);
          } else {
            playAyahTrack(ayahNum);
          }
        } else {
          // Reached repeat target for this verse! Reset verse repeat ref to 1
          verseRepeatRef.current = 1;
          setCurrentVerseRepeat(1);

          // Advance to next verse in range
          if (ayahNum < endAyah) {
            const nextAyah = ayahNum + 1;
            currentAyahRef.current = nextAyah;
            setCurrentAyahIndex(nextAyah);

            if (settings.delaySeconds > 0) {
              setIsDelaying(true);
              delayTimerRef.current = setTimeout(() => {
                setIsDelaying(false);
                playAyahTrack(nextAyah);
              }, settings.delaySeconds * 1000);
            } else {
              playAyahTrack(nextAyah);
            }
          } else {
            // Reached end of range! Check range repeats
            if (rangeLoopRef.current < settings.rangeRepeats) {
              rangeLoopRef.current += 1;
              setCurrentRangeLoop(rangeLoopRef.current);

              const firstAyah = startAyah;
              currentAyahRef.current = firstAyah;
              setCurrentAyahIndex(firstAyah);

              if (settings.delaySeconds > 0) {
                setIsDelaying(true);
                delayTimerRef.current = setTimeout(() => {
                  setIsDelaying(false);
                  playAyahTrack(firstAyah);
                }, settings.delaySeconds * 1000);
              } else {
                playAyahTrack(firstAyah);
              }
            } else {
              // Complete! Reset all refs & state
              finish();
              verseRepeatRef.current = 1;
              rangeLoopRef.current = 1;
              setCurrentVerseRepeat(1);
              setCurrentRangeLoop(1);
            }
          }
        }
      };
    },
    [finish, setPlaying]
  );
  playAyahTrackRef.current = playAyahTrack;

  const play = () => {
    if (isPlayingRef.current) return;
    setPlaying(true);
    playAyahTrack(currentAyahRef.current);
  };

  const pause = () => {
    audioRef.current?.pause();
    clearDelay();
    setPlaying(false);
  };

  const togglePlayPause = () => (isPlayingRef.current ? pause() : play());

  const stop = () => {
    pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    setSessionActive(false);
    verseRepeatRef.current = 1;
    rangeLoopRef.current = 1;
    cumulativePhaseRef.current = 'verse_repeat';
    currentAyahRef.current = startAyah;
    setCurrentAyahIndex(startAyah);
    setCurrentVerseRepeat(1);
    setCurrentRangeLoop(1);
  };

  /** Moves to an ayah, and recites from it straight away if already playing. */
  const selectAyah = (ayahNum: number) => {
    verseRepeatRef.current = 1;
    cumulativePhaseRef.current = 'verse_repeat';
    currentAyahRef.current = ayahNum;
    setCurrentAyahIndex(ayahNum);
    setCurrentVerseRepeat(1);
    if (isPlayingRef.current) {
      clearDelay();
      playAyahTrack(ayahNum);
    }
  };

  const nextAyah = () => {
    if (currentAyahRef.current < endAyah) selectAyah(currentAyahRef.current + 1);
  };

  const prevAyah = () => {
    if (currentAyahRef.current > startAyah) selectAyah(currentAyahRef.current - 1);
  };

  const changePlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  return {
    isPlaying,
    isDelaying,
    sessionActive,
    currentAyahIndex,
    currentVerseRepeat,
    currentRangeLoop,
    playbackRate,
    selectAyah,
    play,
    pause,
    togglePlayPause,
    stop,
    nextAyah,
    prevAyah,
    changePlaybackRate,
  };
}
