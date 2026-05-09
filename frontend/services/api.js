import axios from 'axios';

const BASE_URL = 'http://127.0.0.1:8000';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
});

// OCR Upload
export const uploadExamPaper = async (file, lang = 'en') => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('lang', lang);        // ← add this
  const response = await api.post('/ocr/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// Admin correction — now includes exam_duration_minutes
export const saveCorrections = async (examId, questions, durationMinutes = 180) => {
  const response = await api.post('/admin/correct', {
    exam_id: examId,
    questions,
    exam_duration_minutes: durationMinutes,   // ← ADDED
  });
  return response.data;
};

// Save answer key
export const saveAnswerKey = async (examId, answers) => {
  const response = await api.post('/evaluation/answer-key', {
    exam_id: examId,
    answers,
  });
  return response.data;
};

// Get corrected questions
export const getQuestions = async (examId) => {
  const response = await api.get(`/admin/questions/${examId}`);
  return response.data;
};