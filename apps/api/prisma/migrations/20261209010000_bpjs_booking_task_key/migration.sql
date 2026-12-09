DROP INDEX "bpjs_queue_tasks_kode_booking_key";

CREATE UNIQUE INDEX "bpjs_queue_tasks_booking_task_key"
ON "bpjs_queue_tasks"("kode_booking", "task_id");
