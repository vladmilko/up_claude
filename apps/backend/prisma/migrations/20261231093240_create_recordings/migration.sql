-- CreateTable
CREATE TABLE "recordings" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size" BIGINT NOT NULL,
    "object_key" TEXT NOT NULL,
    "uploaded_at" TIMESTAMP(3),

    CONSTRAINT "recordings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recordings_meeting_id_key" ON "recordings"("meeting_id");

-- CreateIndex
CREATE UNIQUE INDEX "recordings_object_key_key" ON "recordings"("object_key");

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
