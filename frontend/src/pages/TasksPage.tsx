import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import api from '../api/api';
import { useAuth } from '../contexts/AuthContext';
import { Task, TaskStatus } from '../types';

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'TODO', label: 'To Do' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'DONE', label: 'Done' },
];

const NEXT_STATUS: Record<TaskStatus, TaskStatus | null> = {
  TODO: 'IN_PROGRESS',
  IN_PROGRESS: 'DONE',
  DONE: null,
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
};

interface EditState {
  id: string;
  title: string;
  description: string;
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [editing, setEditing] = useState<EditState | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) {
      navigate('/login');
      return;
    }

    api.get<Task[]>('/tasks').then((r) => setTasks(r.data));

    const socket = io('http://localhost:3000');
    socketRef.current = socket;

    socket.on('connect', () => setWsConnected(true));
    socket.on('disconnect', () => setWsConnected(false));

    socket.on(
      'task:updated',
      ({ id, status }: { id: string; status: TaskStatus; timestamp: string }) => {
        setTasks((prev) =>
          prev.map((t) => (t.id === id ? { ...t, status } : t)),
        );
      },
    );

    socket.on('task:created', (task: Task) => {
      setTasks((prev) => {
        if (prev.some((t) => t.id === task.id)) return prev;
        return [task, ...prev];
      });
    });

    socket.on('task:deleted', ({ id }: { id: string }) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    });

    return () => {
      socket.disconnect();
    };
  }, [token, navigate]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      await api.post('/tasks', {
        title: newTitle.trim(),
        description: newDesc.trim() || undefined,
      });
      setNewTitle('');
      setNewDesc('');
    } finally {
      setCreating(false);
    }
  };

  const handleAdvance = (task: Task) => {
    const next = NEXT_STATUS[task.status];
    if (!next) return;
    api.patch(`/tasks/${task.id}`, { status: next });
  };

  const handleDelete = (id: string) => {
    api.delete(`/tasks/${id}`);
  };

  const startEdit = (task: Task) => {
    setEditing({ id: task.id, title: task.title, description: task.description ?? '' });
  };

  const cancelEdit = () => setEditing(null);

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    await api.patch(`/tasks/${editing.id}`, {
      title: editing.title.trim(),
      description: editing.description.trim() || null,
    });
    setTasks((prev) =>
      prev.map((t) =>
        t.id === editing.id
          ? { ...t, title: editing.title.trim(), description: editing.description.trim() || null }
          : t,
      ),
    );
    setEditing(null);
  };

  const tasksByStatus = (status: TaskStatus) =>
    tasks.filter((t) => t.status === status);

  return (
    <div className="page">
      <header className="header">
        <span className="header-logo">OpKit</span>
        <div className="header-right">
<button
            className="btn-logout"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            Logout
          </button>
        </div>
      </header>

      <div className="create-section">
        <form className="create-form" onSubmit={handleCreate}>
          <input
            className="input"
            placeholder="New task title *"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="Description (optional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <button type="submit" disabled={creating} className="btn-primary">
            {creating ? 'Adding…' : '+ Add Task'}
          </button>
        </form>
      </div>

      <div className="kanban">
        {COLUMNS.map((col) => (
          <div key={col.status} className={`column column-${col.status.toLowerCase()}`}>
            <div className="column-header">
              <span className="column-title">{col.label}</span>
              <span className="column-count">{tasksByStatus(col.status).length}</span>
            </div>
            <div className="task-list">
              {tasksByStatus(col.status).map((task) =>
                editing?.id === task.id ? (
                  <form key={task.id} className="task-card task-card--editing" onSubmit={saveEdit}>
                    <input
                      className="input input--sm"
                      value={editing.title}
                      onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                      required
                      autoFocus
                    />
                    <input
                      className="input input--sm"
                      placeholder="Description (optional)"
                      value={editing.description}
                      onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                    />
                    <div className="task-actions">
                      <button type="submit" className="btn-advance">Save</button>
                      <button type="button" className="btn-delete" onClick={cancelEdit} title="Cancel">
                        &times;
                      </button>
                    </div>
                  </form>
                ) : (
                  <div key={task.id} className="task-card">
                    <p className="task-title">{task.title}</p>
                    {task.description && (
                      <p className="task-desc">{task.description}</p>
                    )}
                    <div className="task-actions">
                      {NEXT_STATUS[task.status] && (
                        <button
                          className="btn-advance"
                          onClick={() => handleAdvance(task)}
                          title={`Move to ${STATUS_LABEL[NEXT_STATUS[task.status]!]}`}
                        >
                          {STATUS_LABEL[NEXT_STATUS[task.status]!]} &rarr;
                        </button>
                      )}
                      <button
                        className="btn-edit"
                        onClick={() => startEdit(task)}
                        title="Edit task"
                      >
                        ✎
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => handleDelete(task.id)}
                        title="Delete task"
                      >
                        &times;
                      </button>
                    </div>
                  </div>
                ),
              )}
              {tasksByStatus(col.status).length === 0 && (
                <p className="empty-col">No tasks</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
