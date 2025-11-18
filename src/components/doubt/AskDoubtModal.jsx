import React, { useMemo, useState } from 'react';
import { Plus, X, AlertCircle, Info } from 'lucide-react';
import DoubtService from '../../services/doubtService';
import TaskService from '../../services/taskService';

const defaultQuestion = (questionFields) =>
  questionFields.reduce((acc, field) => {
    acc[field.id] = '';
    return acc;
  }, {});

const FieldRenderer = ({ field, value, onChange, error }) => {
  const baseClasses =
    'w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition text-sm';

  if (field.type === 'textarea') {
    return (
      <textarea
        rows={field.rows || 3}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
        className={`${baseClasses} ${error ? 'border-red-500' : 'border-gray-200'}`}
      />
    );
  }

  if (field.type === 'select' || field.type === 'dropdown') {
    return (
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className={`${baseClasses} ${error ? 'border-red-500' : 'border-gray-200'}`}
      >
        <option value="">Select option</option>
        {(field.options || []).map((opt) => (
          <option key={opt.value || opt} value={opt.value || opt}>
            {opt.label || opt}
          </option>
        ))}
      </select>
    );
  }

  if (field.type === 'file') {
    return (
      <input
        type="file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          onChange(file ? { name: file.name, size: file.size, type: file.type } : null);
        }}
        className="w-full text-sm text-gray-600"
      />
    );
  }

  return (
    <input
      type={field.type || 'text'}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder}
      className={`${baseClasses} ${error ? 'border-red-500' : 'border-gray-200'}`}
    />
  );
};

const AskDoubtModal = ({
  task,
  categoryId,
  currentUser,
  isOpen = false,
  onClose,
  onSuccess
}) => {
  if (!isOpen || !task || !currentUser) {
    return null;
  }

  const effectiveCategoryId = categoryId || task?.categoryId || task?.category_id || task?.category;

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const formTemplate = useMemo(
    () => DoubtService.getFormByCategoryId(effectiveCategoryId),
    [effectiveCategoryId]
  );

  const [generalFields, setGeneralFields] = useState(() => {
    const initial = {};
    (formTemplate?.generalFields || []).forEach((field) => {
      initial[field.id] = field.defaultValue || '';
    });
    return initial;
  });

  const [questionList, setQuestionList] = useState(() => [
    defaultQuestion(formTemplate?.questionFields || [])
  ]);

  const faqs = useMemo(
    () => DoubtService.getFaqsByCategory(effectiveCategoryId).filter((faq) => faq.active !== false),
    [effectiveCategoryId]
  );

  const existingThreads = useMemo(
    () => DoubtService.getThreadByTaskId(task.id),
    [task.id]
  );

  const validate = () => {
    const newErrors = {};

    (formTemplate?.generalFields || []).forEach((field) => {
      if (field.required && !generalFields[field.id]) {
        newErrors[field.id] = 'This field is required';
      }
    });

    questionList.forEach((question, index) => {
      (formTemplate?.questionFields || []).forEach((field) => {
        const value = question[field.id];
        if (field.required && (!value || (typeof value === 'object' && !value?.name))) {
          newErrors[`q_${index}_${field.id}`] = 'This field is required';
        }
      });
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleGeneralChange = (fieldId, value) => {
    setGeneralFields((prev) => ({
      ...prev,
      [fieldId]: value
    }));
  };

  const handleQuestionChange = (index, fieldId, value) => {
    setQuestionList((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        [fieldId]: value
      };
      return updated;
    });
    setErrors((prev) => {
      const updated = { ...prev };
      delete updated[`q_${index}_${fieldId}`];
      return updated;
    });
  };

  const handleAddQuestion = () => {
    setQuestionList((prev) => [...prev, defaultQuestion(formTemplate?.questionFields || [])]);
  };

  const handleRemoveQuestion = (index) => {
    if (questionList.length === 1) return;
    setQuestionList((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if (submitting) return;

    if (!validate()) {
      return;
    }

    // Check if there's already an open doubt thread for this task
    const openThread = existingThreads.find(thread => thread.status === 'open');
    if (openThread) {
      setErrors({ submit: 'You already have an open doubt for this task. Please wait for the team leader to respond.' });
      return;
    }

    setSubmitting(true);
    try {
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
        console.error('Task not found in TaskService:', {
          providedTaskId: task.id,
          providedTaskTitle: task.title,
          allTaskIds: allTasks.map(t => ({ id: t.id, title: t.title }))
        });
        setErrors({ submit: `Task not found. Please refresh the page and try again. Task ID: ${task.id}` });
        setSubmitting(false);
        return;
      }

      // Use the verified task ID and title
      const verifiedTaskId = currentTask.id;
      const verifiedTaskTitle = currentTask.title || task.title;

      console.log('Creating doubt thread for task:', {
        verifiedTaskId,
        verifiedTaskTitle,
        categoryId: effectiveCategoryId
      });

      const serializedQuestions = questionList.map((question) => {
        const formatted = {
          question: question.question || question.q_text || '',
          metadata: {}
        };

        (formTemplate?.questionFields || []).forEach((field) => {
          if (field.id === 'question') return;
          if (field.type === 'file') {
            formatted.attachment = question[field.id] || null;
          } else {
            formatted.metadata[field.id] = question[field.id];
          }
        });

        if (!formatted.question && formTemplate?.questionFields?.[0]) {
          formatted.question = question[formTemplate.questionFields[0].id];
        }

        return formatted;
      });

      const threadResult = DoubtService.createThread({
        taskId: verifiedTaskId,
        taskTitle: verifiedTaskTitle,
        categoryId: effectiveCategoryId,
        raisedBy: currentUser?.id || currentUser?.user_id || 'unknown',
        formData: formTemplate,
        questions: serializedQuestions,
        generalFields
      });

      if (!threadResult.success) {
        setErrors({ submit: threadResult.message });
        setSubmitting(false);
        return;
      }

      // Use verified task ID when marking doubt
      const markResult = TaskService.markDoubtRaised(
        verifiedTaskId,
        threadResult.thread.id,
        currentUser?.username || currentUser?.id || 'unknown'
      );

      if (!markResult.success) {
        setErrors({ submit: markResult.message });
        setSubmitting(false);
        return;
      }

      onSuccess?.({
        thread: threadResult.thread,
        task: markResult.task
      });
      onClose?.();
    } catch (error) {
      console.error('Error submitting doubt:', error);
      setErrors({ submit: error.message || 'Failed to raise doubt' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-6">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-4 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-semibold">Raise a Doubt</h2>
            <p className="text-sm text-blue-100">
              Task: {task.title} • You can submit multiple questions in one request
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/20 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {existingThreads.length > 0 && (
            <div className="border border-slate-200 bg-slate-50 rounded-xl p-4">
              <div className="flex items-center gap-2 text-slate-700 font-semibold">
                <Info size={18} />
                <span>Your previous questions on this task</span>
              </div>
              <div className="mt-3 space-y-3">
                {existingThreads.map((thread) => (
                  <div key={thread.id} className="bg-white rounded-lg border border-slate-200 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Raised on {new Date(thread.createdAt).toLocaleString()}</span>
                      <span className={`px-2 py-1 rounded-full border ${
                        thread.status === 'open'
                          ? 'border-purple-300 text-purple-600 bg-purple-50'
                          : 'border-emerald-300 text-emerald-600 bg-emerald-50'
                      }`}>
                        {thread.status === 'open' ? 'Awaiting response' : 'Answered'}
                      </span>
                    </div>
                    {thread.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className={`rounded-lg border px-3 py-2 text-sm ${
                          entry.type === 'question'
                            ? 'border-purple-200 bg-purple-50/60 text-purple-800'
                            : 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs opacity-80 mb-1">
                          <span>{entry.type === 'question' ? 'You asked' : 'Team Leader answered'}</span>
                          <span>{new Date(entry.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="whitespace-pre-wrap">{entry.text}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
          {faqs.length > 0 && (
            <div className="border border-blue-100 bg-blue-50/70 rounded-xl p-4">
              <div className="flex items-center gap-2 text-blue-700 font-semibold">
                <Info size={18} />
                <span>Helpful FAQs for this Category</span>
              </div>
              <div className="mt-3 space-y-3">
                {faqs.map((faq) => (
                  <div key={faq.id} className="bg-white/80 rounded-lg p-3 border border-blue-100">
                    <p className="font-medium text-sm text-blue-900">{faq.question}</p>
                    <p className="text-sm text-blue-700 mt-1">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {formTemplate?.generalFields?.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-800">General Details</h3>
              {formTemplate.generalFields.map((field) => (
                <div key={field.id}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </label>
                  <FieldRenderer
                    field={field}
                    value={generalFields[field.id]}
                    onChange={(value) => handleGeneralChange(field.id, value)}
                    error={errors[field.id]}
                  />
                  {errors[field.id] && (
                    <p className="mt-1 text-xs text-red-500">{errors[field.id]}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-800">Questions</h3>
              <button
                className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
                onClick={handleAddQuestion}
              >
                <Plus size={16} />
                Add Question
              </button>
            </div>

            {questionList.map((question, index) => (
              <div key={`question-${index}`} className="border border-gray-200 rounded-xl p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-semibold text-gray-600">
                    Question {index + 1}
                  </span>
                  {questionList.length > 1 && (
                    <button
                      onClick={() => handleRemoveQuestion(index)}
                      className="text-xs text-red-500 hover:text-red-600"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {(formTemplate?.questionFields || []).map((field) => (
                  <div key={field.id}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {field.label}
                      {field.required && <span className="text-red-500 ml-1">*</span>}
                    </label>
                    <FieldRenderer
                      field={field}
                      value={question[field.id]}
                      onChange={(value) => handleQuestionChange(index, field.id, value)}
                      error={errors[`q_${index}_${field.id}`]}
                    />
                    {errors[`q_${index}_${field.id}`] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors[`q_${index}_${field.id}`]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {errors.submit && (
            <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <AlertCircle size={18} />
              <span>{errors.submit}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex justify-between items-center">
          <p className="text-xs text-gray-500">
            Doubts are sent to your team leader. Task will pause until they respond.
          </p>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting || existingThreads.some(thread => thread.status === 'open')}
              className="px-5 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {submitting ? 'Submitting...' : existingThreads.some(thread => thread.status === 'open') ? 'Doubt Already Raised' : 'Submit Doubt'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AskDoubtModal;

