import React, { useMemo, useState } from 'react';
import { X, AlertCircle, CheckCircle2 } from 'lucide-react';
import DoubtService, { DOUBT_STATUS } from '../../services/doubtService';
import TaskService from '../../services/taskService';

const getUnansweredQuestions = (entries = []) => {
  const answeredQuestionIds = new Set();

  entries.forEach((entry, index) => {
    if (entry.type === 'answer') {
      for (let i = index - 1; i >= 0; i -= 1) {
        const candidate = entries[i];
        if (candidate.type === 'question' && !answeredQuestionIds.has(candidate.id)) {
          answeredQuestionIds.add(candidate.id);
          break;
        }
      }
    }
  });

  return entries.filter((entry) => entry.type === 'question' && !answeredQuestionIds.has(entry.id));
};

const TimelineEntry = ({ entry }) => {
  const isQuestion = entry.type === 'question';
  return (
    <div
      className={`rounded-xl border p-4 ${
        isQuestion ? 'border-blue-200 bg-blue-50/60' : 'border-emerald-200 bg-emerald-50/60'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <span
          className={`text-xs font-semibold uppercase ${
            isQuestion ? 'text-blue-600' : 'text-emerald-600'
          }`}
        >
          {isQuestion ? 'Question' : 'Answer'}
        </span>
        <span className="text-xs text-gray-500">
          {new Date(entry.createdAt).toLocaleString()}
        </span>
      </div>
      <p className="text-sm text-gray-700 whitespace-pre-wrap">{entry.text}</p>
      {entry.attachment && (
        <div className="mt-3 text-xs text-gray-600">
          Attachment: <span className="font-medium">{entry.attachment.name || entry.attachment}</span>
        </div>
      )}
    </div>
  );
};

const AnswerDoubtModal = ({ task, thread, currentUser, onClose, onSuccess }) => {
  const unansweredQuestions = useMemo(
    () => getUnansweredQuestions(thread?.entries || []),
    [thread]
  );

  const [answers, setAnswers] = useState(() =>
    unansweredQuestions.reduce((acc, question) => {
      acc[question.id] = {
        answer: '',
        addToFaq: true,
        followUpRequired: false
      };
      return acc;
    }, {})
  );
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const newErrors = {};
    if (unansweredQuestions.length === 0) {
      newErrors.submit = 'All questions in this thread already have answers.';
    }

    unansweredQuestions.forEach((question) => {
      const answerText = answers[question.id]?.answer?.trim();
      if (!answerText) {
        newErrors[question.id] = 'Answer is required';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAnswerChange = (questionId, key, value) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        [key]: value
      }
    }));
    setErrors((prev) => {
      const updated = { ...prev };
      if (key === 'answer') {
        delete updated[questionId];
      }
      return updated;
    });
  };

  const handleSubmit = () => {
    if (submitting) return;
    if (!validate()) return;

    setSubmitting(true);
    try {
      const answerPayload = unansweredQuestions.map((question) => ({
        questionId: question.id,
        answer: answers[question.id].answer.trim(),
        followUpRequired: answers[question.id].followUpRequired,
        addToFaq: answers[question.id].addToFaq
      }));

      const appendResult = DoubtService.appendAnswer({
        threadId: thread.id,
        answers: answerPayload,
        answeredBy: currentUser?.id || currentUser?.user_id || 'teamLeader'
      });

      if (!appendResult.success) {
        setErrors({ submit: appendResult.message });
        setSubmitting(false);
        return;
      }

      answerPayload
        .filter((answer) => answer.addToFaq)
        .forEach((answer) => {
          const questionEntry = unansweredQuestions.find((q) => q.id === answer.questionId);
          if (!questionEntry) return;
          DoubtService.addFaqEntry(thread.categoryId, {
            question: questionEntry.text,
            answer: answer.answer,
            createdBy: currentUser?.username || currentUser?.id,
            sourceThreadId: thread.id
          });
        });

      const hasFollowUps = answerPayload.some((a) => a.followUpRequired);

      DoubtService.updateThreadStatus(
        thread.id,
        hasFollowUps ? DOUBT_STATUS.OPEN : DOUBT_STATUS.ANSWERED
      );

      // CRITICAL: Verify task exists in TaskService and get the latest version
      // This prevents "task not found" errors from stale task objects
      const allTasks = TaskService.getAllTasks();
      const currentTask = allTasks.find(t => {
        // Try to match by ID (handle both string and number comparisons)
        const taskIdStr = String(task.id || '').trim();
        const tIdStr = String(t.id || '').trim();
        return taskIdStr === tIdStr && taskIdStr !== '';
      });

      if (!currentTask) {
        console.error('Task not found in TaskService when marking doubt resolved:', {
          providedTaskId: task.id,
          providedTaskTitle: task.title,
          allTaskIds: allTasks.map(t => ({ id: t.id, title: t.title }))
        });
        setErrors({ submit: `Task not found. Please refresh the page and try again. Task ID: ${task.id}` });
        setSubmitting(false);
        return;
      }

      // Use the verified task ID when marking doubt resolved
      const verifiedTaskId = currentTask.id;
      
      console.log('Marking doubt resolved for task:', {
        verifiedTaskId,
        taskTitle: currentTask.title,
        hasFollowUps,
        keepOnHold: hasFollowUps
      });

      const taskResult = TaskService.markDoubtResolved(
        verifiedTaskId,
        currentUser?.username || currentUser?.id || 'teamLeader',
        {
          restorePreviousStatus: false,
          keepOnHold: hasFollowUps
        }
      );

      if (!taskResult.success) {
        console.error('Failed to mark doubt resolved:', taskResult.message);
        setErrors({ submit: taskResult.message });
        setSubmitting(false);
        return;
      }

      console.log('✅ Doubt resolved successfully:', {
        taskId: verifiedTaskId,
        newStatus: taskResult.task?.status,
        threadStatus: hasFollowUps ? DOUBT_STATUS.OPEN : DOUBT_STATUS.ANSWERED
      });

      onSuccess?.({
        thread: appendResult.thread,
        task: taskResult.task
      });
      onClose?.();
    } catch (error) {
      console.error('Error answering doubt:', error);
      setErrors({ submit: error.message || 'Failed to submit answers' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-6">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-6 py-4 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-semibold">Answer Doubt</h2>
            <p className="text-sm text-emerald-100">
              Task: {task.title} • Thread #{thread.id.slice(-6)}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/20 transition">
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <div className="w-1/2 border-r border-gray-100 overflow-y-auto px-6 py-5 space-y-4 bg-slate-50/40">
            <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
              Conversation Timeline
            </h3>
            {(thread?.entries || []).map((entry) => (
              <TimelineEntry key={entry.id} entry={entry} />
            ))}
          </div>

          <div className="w-1/2 overflow-y-auto px-6 py-5 space-y-5">
            <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
              Provide Answers
            </h3>

            {unansweredQuestions.length === 0 ? (
              <div className="border border-emerald-200 bg-emerald-50 rounded-xl p-4 flex items-center gap-3 text-emerald-700">
                <CheckCircle2 size={20} />
                <span>All questions in this thread have been answered.</span>
              </div>
            ) : (
              unansweredQuestions.map((question) => (
                <div key={question.id} className="border border-gray-200 rounded-xl p-4 space-y-3">
                  <div className="text-sm text-gray-500">
                    Raised on {new Date(question.createdAt).toLocaleString()}
                  </div>
                  <p className="text-sm font-medium text-gray-800 whitespace-pre-wrap">
                    {question.text}
                  </p>
                  <textarea
                    rows={4}
                    className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      errors[question.id] ? 'border-red-400' : 'border-gray-200'
                    }`}
                    placeholder="Type your answer..."
                    value={answers[question.id]?.answer || ''}
                    onChange={(e) => handleAnswerChange(question.id, 'answer', e.target.value)}
                  />
                  {errors[question.id] && (
                    <p className="text-xs text-red-500">{errors[question.id]}</p>
                  )}

                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={answers[question.id]?.addToFaq ?? true}
                        onChange={(e) =>
                          handleAnswerChange(question.id, 'addToFaq', e.target.checked)
                        }
                      />
                      Save as FAQ for this category
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={answers[question.id]?.followUpRequired ?? false}
                        onChange={(e) =>
                          handleAnswerChange(question.id, 'followUpRequired', e.target.checked)
                        }
                      />
                      Follow-up required
                    </label>
                  </div>
                </div>
              ))
            )}

            {errors.submit && (
              <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                <AlertCircle size={18} />
                <span>{errors.submit}</span>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || unansweredQuestions.length === 0}
            className="px-5 py-2 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 transition disabled:opacity-70"
          >
            {submitting ? 'Saving...' : 'Submit Answers'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AnswerDoubtModal;

