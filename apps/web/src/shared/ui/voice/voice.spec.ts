import { describe, expect, it } from 'vitest';
import { appendSpeechTranscript } from './speechRecognition';

describe('appendSpeechTranscript', () => {
  it('starts with the transcript when the field is empty', () => {
    expect(appendSpeechTranscript('', '2kg arroz')).toBe('2kg arroz');
  });

  it('separates the transcript from existing text with a space', () => {
    expect(appendSpeechTranscript('2kg arroz', '1 leite')).toBe(
      '2kg arroz 1 leite',
    );
  });

  it('adds no space after a separator', () => {
    expect(appendSpeechTranscript('2kg arroz,', '1 leite')).toBe(
      '2kg arroz,1 leite',
    );
  });

  it('trims surrounding whitespace', () => {
    expect(appendSpeechTranscript('  ', '  leite  ')).toBe('leite');
  });
});
