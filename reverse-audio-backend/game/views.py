import os
import json
import tempfile
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework import status
from google import genai
from google.genai import types

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

@api_view(['POST'])
@parser_classes([JSONParser])
def phonetic_reverse_view(request):
    lyrics = request.data.get('lyrics', '').strip()
    if not lyrics:
        return Response({'error': 'Lyrics text is required.'}, status=status.HTTP_400_BAD_REQUEST)

    prompt = f"""
    You are a vocal coach for a Reverse Singing Challenge game.
    Take the following phrase/lyrics: "{lyrics}"
    1. Reverse the exact phonetic sounds of the phrase (how it sounds when played backwards).
    2. Write out a pronounceable phonetic guide (syllable by syllable) so a singer can read and sing it backwards accurately.
    3. Keep the output concise, clear, and easy to read aloud.
    Respond ONLY in JSON with keys: "phonetic_guide" (string) and "tips" (short 1-sentence pronunciation tip).
    """

    try:
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
            ),
        )
        return Response(json.loads(response.text))
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@parser_classes([MultiPartParser, FormParser])
def judge_audio_view(request):
    original_audio = request.FILES.get('original_audio')
    unreversed_attempt = request.FILES.get('unreversed_attempt')
    mode = request.data.get('mode', 'cheer')
    target_lyrics = request.data.get('lyrics', 'Unknown phrase')

    if not original_audio or not unreversed_attempt:
        return Response(
            {'error': 'Both original_audio and unreversed_attempt files are required.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    orig_path = None
    attempt_path = None

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as tmp_orig:
            for chunk in original_audio.chunks():
                tmp_orig.write(chunk)
            orig_path = tmp_orig.name

        with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as tmp_att:
            for chunk in unreversed_attempt.chunks():
                tmp_att.write(chunk)
            attempt_path = tmp_att.name

        uploaded_orig = client.files.upload(file=orig_path)
        uploaded_attempt = client.files.upload(file=attempt_path)

        persona = (
            "You are a savage, hilarious comedy music judge (Roast Mode). Roast their backwards singing attempt playfully while still being fair."
            if mode == "roast"
            else "You are an energetic, hype vocal coach (Cheer Mode). Celebrate their effort and highlight what sounded closest!"
        )

        prompt = f"""
        {persona}
        Audio 1 is the original recording by Player 1 (Reference phrase: "{target_lyrics}").
        Audio 2 is Player 2's attempt at singing the reversed audio, which has been flipped back to forward playback.
        
        Compare Audio 2 against Audio 1 for:
        - Lyric / Phonetic Match
        - Pitch & Melody Accuracy
        - Timing & Rhythm
        
        Return ONLY valid JSON with:
        - "score": integer from 0 to 100
        - "pitch_score": integer from 0 to 100
        - "timing_score": integer from 0 to 100
        - "decoded_words": string (what Audio 2 actually sounded like in English/Malayalam/phonetics)
        - "feedback": string (2-3 lively sentences in {mode} mode)
        """

        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=[uploaded_orig, uploaded_attempt, prompt],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
            ),
        )

        return Response(json.loads(response.text))

    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    finally:
        if orig_path and os.path.exists(orig_path):
            os.remove(orig_path)
        if attempt_path and os.path.exists(attempt_path):
            os.remove(attempt_path)
