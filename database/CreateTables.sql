-- 全新資料庫結構；不會搬移或覆寫既有資料。
SET XACT_ABORT ON;
GO
IF OBJECT_ID(N'dbo.TrainingDocumentsNumbers', N'SO') IS NULL
CREATE SEQUENCE dbo.[TrainingDocumentsNumbers] AS INT START WITH 1 INCREMENT BY 1;
GO
IF OBJECT_ID(N'dbo.TrainingSubjectsNumbers', N'SO') IS NULL
CREATE SEQUENCE dbo.[TrainingSubjectsNumbers] AS INT START WITH 1 INCREMENT BY 1;
GO
IF OBJECT_ID(N'dbo.TrainingChaptersNumbers', N'SO') IS NULL
CREATE SEQUENCE dbo.[TrainingChaptersNumbers] AS INT START WITH 1 INCREMENT BY 1;
GO
IF OBJECT_ID(N'dbo.TrainingQuestionsNumbers', N'SO') IS NULL
CREATE SEQUENCE dbo.[TrainingQuestionsNumbers] AS INT START WITH 1 INCREMENT BY 1;
GO
IF OBJECT_ID(N'dbo.WebSettings', N'U') IS NULL
CREATE TABLE dbo.[WebSettings] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [WebSettingNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ThemeCode] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [HeroTitle] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [HeroSubtitle] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [Announcement] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [UpdatedBy] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [UpdatedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.Departments', N'U') IS NULL
CREATE TABLE dbo.[Departments] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [DepartmentNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [IsActive] BIT NULL DEFAULT (0),
    [UpdatedBy] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [UpdatedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.Employees', N'U') IS NULL
CREATE TABLE dbo.[Employees] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [EmployeeNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [EmployeeName] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [Gender] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [Age] INT NULL DEFAULT (0),
    [DepartmentNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [PositionName] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [Traits] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [Biography] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [PhotoFile] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [IsActive] BIT NULL DEFAULT (0),
    [UpdatedBy] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [UpdatedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.OperationCategories', N'U') IS NULL
CREATE TABLE dbo.[OperationCategories] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [CategoryNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [DisplayOrder] INT NULL DEFAULT (0),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.AttendanceRecords', N'U') IS NULL
CREATE TABLE dbo.[AttendanceRecords] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [EmployeeNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [AttendanceAction] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ClockedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [ClockedAtUtc] DATETIME2 NULL,
    [WorkDate] DATE NULL,
    [SourceIp] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.OperationSubmissions', N'U') IS NULL
CREATE TABLE dbo.[OperationSubmissions] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [SheetNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SheetDate] DATE NULL,
    [CampusCode] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [CategoryNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [Quantity] INT NULL DEFAULT (0),
    [SubmissionNote] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [EmployeeNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ReviewStatus] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SubmittedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.OperationActivities', N'U') IS NULL
CREATE TABLE dbo.[OperationActivities] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [SheetNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ActivityAction] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ActivityMessage] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [EmployeeNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ActorRole] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ActivityTime] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingDocuments', N'U') IS NULL
CREATE TABLE dbo.[TrainingDocuments] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [DocumentNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [FileName] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [DocumentTitle] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [RoleCategory] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [SourceSize] INT NULL DEFAULT (0),
    [SourceModified] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [IsActive] BIT NULL DEFAULT (0),
    [ImportedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [SourceKind] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ParseStatus] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ParseMessage] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [FileNameDigest] AS CONVERT(VARBINARY(32),HASHBYTES('SHA2_256',[FileName])) PERSISTED,
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingSections', N'U') IS NULL
CREATE TABLE dbo.[TrainingSections] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [DocumentNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SectionOrder] INT NULL DEFAULT (0),
    [Heading] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [SectionContent] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingSubjects', N'U') IS NULL
CREATE TABLE dbo.[TrainingSubjects] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [SubjectNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [TrainingDomain] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SubjectName] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [MockQuestionCount] INT NULL DEFAULT (0),
    [MockDurationMinutes] INT NULL DEFAULT (0),
    [MockPassScore] INT NULL DEFAULT (0),
    [IsActive] BIT NULL DEFAULT (0),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingChapters', N'U') IS NULL
CREATE TABLE dbo.[TrainingChapters] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [ChapterNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SubjectNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ChapterCode] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ChapterName] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [DisplayOrder] INT NULL DEFAULT (0),
    [IsActive] BIT NULL DEFAULT (0),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingQuestions', N'U') IS NULL
CREATE TABLE dbo.[TrainingQuestions] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [QuestionNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [DocumentNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [CategoryName] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [QuestionText] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [OptionsJson] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [CorrectIndex] INT NULL DEFAULT (0),
    [Explanation] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [QuestionType] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [AnswerJson] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [Passage] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [IsActive] BIT NULL DEFAULT (0),
    [TrainingDomain] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SubjectNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ChapterNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ContentJson] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [StructureJson] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [SourceLocator] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [SourceQuestionKey] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [SourceFingerprint] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [ParseConfidence] DECIMAL(18,4) NULL DEFAULT (0),
    [ParseWarningsJson] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [QuestionStatus] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [IsAdminLocked] BIT NULL DEFAULT (0),
    [UpdatedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [DeletedAt] DATETIME2 NULL,
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingAnswers', N'U') IS NULL
CREATE TABLE dbo.[TrainingAnswers] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [QuestionNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [EmployeeNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [AnswerText] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [ReviewStatus] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [Feedback] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [SubmittedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [ReviewerNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ReviewedAt] DATETIME2 NULL,
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingSessions', N'U') IS NULL
CREATE TABLE dbo.[TrainingSessions] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [SessionNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [EmployeeNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SubjectNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [TrainingMode] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SessionStatus] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [ConfigJson] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [StartedAt] DATETIME2 NULL DEFAULT (SYSUTCDATETIME()),
    [ExpiresAt] DATETIME2 NULL,
    [SubmittedAt] DATETIME2 NULL,
    [Score] DECIMAL(18,4) NULL DEFAULT (0),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingSessionQuestions', N'U') IS NULL
CREATE TABLE dbo.[TrainingSessionQuestions] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [SessionNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [QuestionNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [QuestionOrder] INT NULL DEFAULT (0),
    [SnapshotJson] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [ResponseJson] NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
    [IsFlagged] BIT NULL DEFAULT (0),
    [IsCorrect] BIT NULL DEFAULT (0),
    [AnsweredAt] DATETIME2 NULL,
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.TrainingWrongQuestions', N'U') IS NULL
CREATE TABLE dbo.[TrainingWrongQuestions] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [EmployeeNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [QuestionNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [AddedAt] DATETIME2 NULL DEFAULT (SYSUTCDATETIME()),
    [RemovedAt] DATETIME2 NULL,
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF OBJECT_ID(N'dbo.ImportStates', N'U') IS NULL
CREATE TABLE dbo.[ImportStates] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [ImportSourceNo] NVARCHAR(50) NULL DEFAULT (SPACE(0)),
    [SourceModifiedAt] DATETIME2 NULL,
    [SourceSize] INT NULL DEFAULT (0),
    [ImportedRows] INT NULL DEFAULT (0),
    [ImportedAt] DATETIME2 NULL DEFAULT (SYSDATETIME()),
    [Remark] NVARCHAR(250) NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NULL DEFAULT (GETDATE())
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_WebSettings_1' AND object_id=OBJECT_ID(N'dbo.WebSettings'))
CREATE UNIQUE INDEX [UX_WebSettings_1] ON dbo.[WebSettings] ([WebSettingNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_Departments_1' AND object_id=OBJECT_ID(N'dbo.Departments'))
CREATE UNIQUE INDEX [UX_Departments_1] ON dbo.[Departments] ([DepartmentNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_Employees_1' AND object_id=OBJECT_ID(N'dbo.Employees'))
CREATE UNIQUE INDEX [UX_Employees_1] ON dbo.[Employees] ([EmployeeNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_OperationCategories_1' AND object_id=OBJECT_ID(N'dbo.OperationCategories'))
CREATE UNIQUE INDEX [UX_OperationCategories_1] ON dbo.[OperationCategories] ([CategoryNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_OperationCategories_2' AND object_id=OBJECT_ID(N'dbo.OperationCategories'))
CREATE UNIQUE INDEX [UX_OperationCategories_2] ON dbo.[OperationCategories] ([DisplayOrder]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_OperationSubmissions_1' AND object_id=OBJECT_ID(N'dbo.OperationSubmissions'))
CREATE UNIQUE INDEX [UX_OperationSubmissions_1] ON dbo.[OperationSubmissions] ([SheetNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingDocuments_1' AND object_id=OBJECT_ID(N'dbo.TrainingDocuments'))
CREATE UNIQUE INDEX [UX_TrainingDocuments_1] ON dbo.[TrainingDocuments] ([DocumentNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingSections_1' AND object_id=OBJECT_ID(N'dbo.TrainingSections'))
CREATE UNIQUE INDEX [UX_TrainingSections_1] ON dbo.[TrainingSections] ([DocumentNo],[SectionOrder]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingSubjects_1' AND object_id=OBJECT_ID(N'dbo.TrainingSubjects'))
CREATE UNIQUE INDEX [UX_TrainingSubjects_1] ON dbo.[TrainingSubjects] ([SubjectNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingSubjects_2' AND object_id=OBJECT_ID(N'dbo.TrainingSubjects'))
CREATE UNIQUE INDEX [UX_TrainingSubjects_2] ON dbo.[TrainingSubjects] ([TrainingDomain],[SubjectName]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingChapters_1' AND object_id=OBJECT_ID(N'dbo.TrainingChapters'))
CREATE UNIQUE INDEX [UX_TrainingChapters_1] ON dbo.[TrainingChapters] ([ChapterNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingChapters_2' AND object_id=OBJECT_ID(N'dbo.TrainingChapters'))
CREATE UNIQUE INDEX [UX_TrainingChapters_2] ON dbo.[TrainingChapters] ([SubjectNo],[ChapterCode]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingSessions_1' AND object_id=OBJECT_ID(N'dbo.TrainingSessions'))
CREATE UNIQUE INDEX [UX_TrainingSessions_1] ON dbo.[TrainingSessions] ([SessionNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingSessionQuestions_1' AND object_id=OBJECT_ID(N'dbo.TrainingSessionQuestions'))
CREATE UNIQUE INDEX [UX_TrainingSessionQuestions_1] ON dbo.[TrainingSessionQuestions] ([SessionNo],[QuestionOrder]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingWrongQuestions_1' AND object_id=OBJECT_ID(N'dbo.TrainingWrongQuestions'))
CREATE UNIQUE INDEX [UX_TrainingWrongQuestions_1] ON dbo.[TrainingWrongQuestions] ([EmployeeNo],[QuestionNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_ImportStates_1' AND object_id=OBJECT_ID(N'dbo.ImportStates'))
CREATE UNIQUE INDEX [UX_ImportStates_1] ON dbo.[ImportStates] ([ImportSourceNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Employees_DepartmentNo')
ALTER TABLE dbo.[Employees] WITH CHECK ADD CONSTRAINT [FK_Employees_DepartmentNo] FOREIGN KEY ([DepartmentNo]) REFERENCES dbo.[Departments] ([DepartmentNo]) ON UPDATE CASCADE;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_AttendanceRecords_EmployeeNo')
ALTER TABLE dbo.[AttendanceRecords] WITH CHECK ADD CONSTRAINT [FK_AttendanceRecords_EmployeeNo] FOREIGN KEY ([EmployeeNo]) REFERENCES dbo.[Employees] ([EmployeeNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_OperationSubmissions_CategoryNo')
ALTER TABLE dbo.[OperationSubmissions] WITH CHECK ADD CONSTRAINT [FK_OperationSubmissions_CategoryNo] FOREIGN KEY ([CategoryNo]) REFERENCES dbo.[OperationCategories] ([CategoryNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_OperationSubmissions_EmployeeNo')
ALTER TABLE dbo.[OperationSubmissions] WITH CHECK ADD CONSTRAINT [FK_OperationSubmissions_EmployeeNo] FOREIGN KEY ([EmployeeNo]) REFERENCES dbo.[Employees] ([EmployeeNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_OperationActivities_SheetNo')
ALTER TABLE dbo.[OperationActivities] WITH CHECK ADD CONSTRAINT [FK_OperationActivities_SheetNo] FOREIGN KEY ([SheetNo]) REFERENCES dbo.[OperationSubmissions] ([SheetNo]) ON DELETE CASCADE;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_OperationActivities_EmployeeNo')
ALTER TABLE dbo.[OperationActivities] WITH CHECK ADD CONSTRAINT [FK_OperationActivities_EmployeeNo] FOREIGN KEY ([EmployeeNo]) REFERENCES dbo.[Employees] ([EmployeeNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingSections_DocumentNo')
ALTER TABLE dbo.[TrainingSections] WITH CHECK ADD CONSTRAINT [FK_TrainingSections_DocumentNo] FOREIGN KEY ([DocumentNo]) REFERENCES dbo.[TrainingDocuments] ([DocumentNo]) ON DELETE CASCADE;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingChapters_SubjectNo')
ALTER TABLE dbo.[TrainingChapters] WITH CHECK ADD CONSTRAINT [FK_TrainingChapters_SubjectNo] FOREIGN KEY ([SubjectNo]) REFERENCES dbo.[TrainingSubjects] ([SubjectNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingQuestions_DocumentNo')
ALTER TABLE dbo.[TrainingQuestions] WITH CHECK ADD CONSTRAINT [FK_TrainingQuestions_DocumentNo] FOREIGN KEY ([DocumentNo]) REFERENCES dbo.[TrainingDocuments] ([DocumentNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingQuestions_SubjectNo')
ALTER TABLE dbo.[TrainingQuestions] WITH CHECK ADD CONSTRAINT [FK_TrainingQuestions_SubjectNo] FOREIGN KEY ([SubjectNo]) REFERENCES dbo.[TrainingSubjects] ([SubjectNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingQuestions_ChapterNo')
ALTER TABLE dbo.[TrainingQuestions] WITH CHECK ADD CONSTRAINT [FK_TrainingQuestions_ChapterNo] FOREIGN KEY ([ChapterNo]) REFERENCES dbo.[TrainingChapters] ([ChapterNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingAnswers_EmployeeNo')
ALTER TABLE dbo.[TrainingAnswers] WITH CHECK ADD CONSTRAINT [FK_TrainingAnswers_EmployeeNo] FOREIGN KEY ([EmployeeNo]) REFERENCES dbo.[Employees] ([EmployeeNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingAnswers_ReviewerNo')
ALTER TABLE dbo.[TrainingAnswers] WITH CHECK ADD CONSTRAINT [FK_TrainingAnswers_ReviewerNo] FOREIGN KEY ([ReviewerNo]) REFERENCES dbo.[Employees] ([EmployeeNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingSessions_EmployeeNo')
ALTER TABLE dbo.[TrainingSessions] WITH CHECK ADD CONSTRAINT [FK_TrainingSessions_EmployeeNo] FOREIGN KEY ([EmployeeNo]) REFERENCES dbo.[Employees] ([EmployeeNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingSessions_SubjectNo')
ALTER TABLE dbo.[TrainingSessions] WITH CHECK ADD CONSTRAINT [FK_TrainingSessions_SubjectNo] FOREIGN KEY ([SubjectNo]) REFERENCES dbo.[TrainingSubjects] ([SubjectNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingSessionQuestions_SessionNo')
ALTER TABLE dbo.[TrainingSessionQuestions] WITH CHECK ADD CONSTRAINT [FK_TrainingSessionQuestions_SessionNo] FOREIGN KEY ([SessionNo]) REFERENCES dbo.[TrainingSessions] ([SessionNo]) ON DELETE CASCADE;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_TrainingWrongQuestions_EmployeeNo')
ALTER TABLE dbo.[TrainingWrongQuestions] WITH CHECK ADD CONSTRAINT [FK_TrainingWrongQuestions_EmployeeNo] FOREIGN KEY ([EmployeeNo]) REFERENCES dbo.[Employees] ([EmployeeNo]);
GO
BEGIN TRY
    BEGIN TRANSACTION;
    -- BEGIN TrainingQuestionNoContract
    -- 建表與歷史修復須同步本區塊；只保護結構，不重編既有資料。
    DECLARE @QuestionContractRows BIGINT;
    SELECT @QuestionContractRows=COUNT_BIG(*) FROM dbo.TrainingQuestions WITH (TABLOCKX,HOLDLOCK);
    IF EXISTS (
        SELECT 1 FROM dbo.TrainingQuestions
        WHERE QuestionNo IS NULL OR TRY_CONVERT(INT,QuestionNo) IS NULL OR TRY_CONVERT(INT,QuestionNo)<1
           OR CONVERT(VARBINARY(100),QuestionNo)
              <> CONVERT(VARBINARY(100),CONVERT(NVARCHAR(50),TRY_CONVERT(INT,QuestionNo)))
    )
        THROW 51010, N'存在無效的 QuestionNo，請先核對歷史資料；建置不會自動改號。', 1;

    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingQuestions_1' AND object_id=OBJECT_ID(N'dbo.TrainingQuestions'))
        CREATE UNIQUE INDEX UX_TrainingQuestions_1 ON dbo.TrainingQuestions(QuestionNo);
    IF NOT EXISTS (
        SELECT 1 FROM sys.indexes i
        WHERE i.object_id=OBJECT_ID(N'dbo.TrainingQuestions') AND i.name=N'UX_TrainingQuestions_1'
          AND i.is_unique=1 AND i.is_disabled=0 AND i.has_filter=0 AND i.ignore_dup_key=0
          AND (SELECT COUNT(*) FROM sys.index_columns ic
               WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id AND ic.key_ordinal>0)=1
          AND EXISTS (SELECT 1 FROM sys.index_columns ic JOIN sys.columns c
                      ON c.object_id=ic.object_id AND c.column_id=ic.column_id
                      WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id AND ic.key_ordinal=1 AND c.name=N'QuestionNo')
    )
        THROW 51010, N'UX_TrainingQuestions_1 定義不符，請先確認索引；不會自動覆寫。', 1;

    IF OBJECT_ID(N'dbo.FK_TrainingAnswers_QuestionNo',N'F') IS NULL
        ALTER TABLE dbo.TrainingAnswers WITH CHECK ADD CONSTRAINT FK_TrainingAnswers_QuestionNo
            FOREIGN KEY(QuestionNo) REFERENCES dbo.TrainingQuestions(QuestionNo) ON UPDATE NO ACTION ON DELETE NO ACTION;
    IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys fk
        WHERE fk.object_id=OBJECT_ID(N'dbo.FK_TrainingAnswers_QuestionNo',N'F')
          AND fk.parent_object_id=OBJECT_ID(N'dbo.TrainingAnswers')
          AND fk.referenced_object_id=OBJECT_ID(N'dbo.TrainingQuestions')
          AND fk.update_referential_action=0 AND fk.delete_referential_action=0
          AND (SELECT COUNT(*) FROM sys.foreign_key_columns fc WHERE fc.constraint_object_id=fk.object_id)=1
          AND EXISTS (SELECT 1 FROM sys.foreign_key_columns fc
                      JOIN sys.columns pc ON pc.object_id=fc.parent_object_id AND pc.column_id=fc.parent_column_id
                      JOIN sys.columns rc ON rc.object_id=fc.referenced_object_id AND rc.column_id=fc.referenced_column_id
                      WHERE fc.constraint_object_id=fk.object_id AND pc.name=N'QuestionNo' AND rc.name=N'QuestionNo')
    )
        THROW 51010, N'FK_TrainingAnswers_QuestionNo 定義不符，必須以 QuestionNo 關聯主檔。', 1;
    ALTER TABLE dbo.TrainingAnswers WITH CHECK CHECK CONSTRAINT FK_TrainingAnswers_QuestionNo;

    IF OBJECT_ID(N'dbo.FK_TrainingSessionQuestions_QuestionNo',N'F') IS NULL
        ALTER TABLE dbo.TrainingSessionQuestions WITH CHECK ADD CONSTRAINT FK_TrainingSessionQuestions_QuestionNo
            FOREIGN KEY(QuestionNo) REFERENCES dbo.TrainingQuestions(QuestionNo) ON UPDATE NO ACTION ON DELETE NO ACTION;
    IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys fk
        WHERE fk.object_id=OBJECT_ID(N'dbo.FK_TrainingSessionQuestions_QuestionNo',N'F')
          AND fk.parent_object_id=OBJECT_ID(N'dbo.TrainingSessionQuestions')
          AND fk.referenced_object_id=OBJECT_ID(N'dbo.TrainingQuestions')
          AND fk.update_referential_action=0 AND fk.delete_referential_action=0
          AND (SELECT COUNT(*) FROM sys.foreign_key_columns fc WHERE fc.constraint_object_id=fk.object_id)=1
          AND EXISTS (SELECT 1 FROM sys.foreign_key_columns fc
                      JOIN sys.columns pc ON pc.object_id=fc.parent_object_id AND pc.column_id=fc.parent_column_id
                      JOIN sys.columns rc ON rc.object_id=fc.referenced_object_id AND rc.column_id=fc.referenced_column_id
                      WHERE fc.constraint_object_id=fk.object_id AND pc.name=N'QuestionNo' AND rc.name=N'QuestionNo')
    )
        THROW 51010, N'FK_TrainingSessionQuestions_QuestionNo 定義不符，必須以 QuestionNo 關聯主檔。', 1;
    ALTER TABLE dbo.TrainingSessionQuestions WITH CHECK CHECK CONSTRAINT FK_TrainingSessionQuestions_QuestionNo;

    IF OBJECT_ID(N'dbo.FK_TrainingWrongQuestions_QuestionNo',N'F') IS NULL
        ALTER TABLE dbo.TrainingWrongQuestions WITH CHECK ADD CONSTRAINT FK_TrainingWrongQuestions_QuestionNo
            FOREIGN KEY(QuestionNo) REFERENCES dbo.TrainingQuestions(QuestionNo) ON UPDATE NO ACTION ON DELETE NO ACTION;
    IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys fk
        WHERE fk.object_id=OBJECT_ID(N'dbo.FK_TrainingWrongQuestions_QuestionNo',N'F')
          AND fk.parent_object_id=OBJECT_ID(N'dbo.TrainingWrongQuestions')
          AND fk.referenced_object_id=OBJECT_ID(N'dbo.TrainingQuestions')
          AND fk.update_referential_action=0 AND fk.delete_referential_action=0
          AND (SELECT COUNT(*) FROM sys.foreign_key_columns fc WHERE fc.constraint_object_id=fk.object_id)=1
          AND EXISTS (SELECT 1 FROM sys.foreign_key_columns fc
                      JOIN sys.columns pc ON pc.object_id=fc.parent_object_id AND pc.column_id=fc.parent_column_id
                      JOIN sys.columns rc ON rc.object_id=fc.referenced_object_id AND rc.column_id=fc.referenced_column_id
                      WHERE fc.constraint_object_id=fk.object_id AND pc.name=N'QuestionNo' AND rc.name=N'QuestionNo')
    )
        THROW 51010, N'FK_TrainingWrongQuestions_QuestionNo 定義不符，必須以 QuestionNo 關聯主檔。', 1;
    ALTER TABLE dbo.TrainingWrongQuestions WITH CHECK CHECK CONSTRAINT FK_TrainingWrongQuestions_QuestionNo;

    EXEC(N'CREATE OR ALTER TRIGGER dbo.TR_TrainingQuestions_PermanentQuestionNo
    ON dbo.TrainingQuestions
    AFTER INSERT, UPDATE, DELETE
    AS
    BEGIN
        SET NOCOUNT ON;
        IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
            RETURN;

        -- 保留停用與軟刪除資料，才能持續保留已發出的編號與歷史關聯。
        IF EXISTS (SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.Id=d.Id WHERE i.Id IS NULL)
            THROW 51011, N''題目永久編號不得刪除；請使用停用或軟刪除。'', 1;
        IF EXISTS (
            SELECT 1 FROM inserted i JOIN deleted d ON d.Id=i.Id
            WHERE ISNULL(CONVERT(VARBINARY(100),i.QuestionNo),0x)
               <> ISNULL(CONVERT(VARBINARY(100),d.QuestionNo),0x)
        )
            THROW 51012, N''QuestionNo 是永久編號，建立後不得修改。'', 1;

        IF EXISTS (
            SELECT 1 FROM inserted
            WHERE QuestionNo IS NULL OR TRY_CONVERT(INT,QuestionNo) IS NULL OR TRY_CONVERT(INT,QuestionNo)<1
               OR CONVERT(VARBINARY(100),QuestionNo)
                  <> CONVERT(VARBINARY(100),CONVERT(NVARCHAR(50),TRY_CONVERT(INT,QuestionNo)))
        )
            THROW 51013, N''QuestionNo 必須是標準格式的正整數編號。'', 1;

        IF EXISTS (SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.Id=i.Id WHERE d.Id IS NULL)
        BEGIN
            DECLARE @PreviousQuestionNo BIGINT;
            SELECT @PreviousQuestionNo=ISNULL(MAX(TRY_CONVERT(BIGINT,q.QuestionNo)),0)
            FROM dbo.TrainingQuestions q WITH (TABLOCKX,HOLDLOCK)
            WHERE NOT EXISTS (
                SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.Id=i.Id
                WHERE d.Id IS NULL AND i.Id=q.Id
            );
            IF EXISTS (
                SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.Id=i.Id
                WHERE d.Id IS NULL AND TRY_CONVERT(BIGINT,i.QuestionNo)<=@PreviousQuestionNo
            )
                THROW 51014, N''新增題目只能使用大於既有最大題號的新編號，不得補號或重用。'', 1;
        END;
    END;');
    ENABLE TRIGGER dbo.TR_TrainingQuestions_PermanentQuestionNo ON dbo.TrainingQuestions;
    -- END TrainingQuestionNoContract
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
IF OBJECT_ID(N'dbo.AdventureWorlds', N'U') IS NULL
CREATE TABLE dbo.[AdventureWorlds] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [WorldNo] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [WorldName] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [Description] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [IsOpen] BIT NOT NULL DEFAULT (0),
    [CurrentVersionNo] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [Remark] NVARCHAR(250) NOT NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NOT NULL DEFAULT (GETDATE())
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_AdventureWorlds_WorldNo' AND object_id=OBJECT_ID(N'dbo.AdventureWorlds'))
CREATE UNIQUE INDEX UX_AdventureWorlds_WorldNo ON dbo.[AdventureWorlds](WorldNo);
GO
IF OBJECT_ID(N'dbo.AdventureDrafts', N'U') IS NULL
CREATE TABLE dbo.[AdventureDrafts] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [WorldNo] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [Revision] INT NOT NULL DEFAULT (1),
    [Content] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [UpdatedBy] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [Remark] NVARCHAR(250) NOT NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NOT NULL DEFAULT (GETDATE())
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_AdventureDrafts_WorldNo' AND object_id=OBJECT_ID(N'dbo.AdventureDrafts'))
CREATE UNIQUE INDEX UX_AdventureDrafts_WorldNo ON dbo.[AdventureDrafts](WorldNo);
GO
IF OBJECT_ID(N'dbo.AdventureVersions', N'U') IS NULL
CREATE TABLE dbo.[AdventureVersions] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [WorldNo] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [VersionNo] NVARCHAR(50) NOT NULL DEFAULT (N'VER_' + REPLACE(CONVERT(NVARCHAR(36), NEWID()), N'-', N'')),
    [FormatVersion] INT NOT NULL DEFAULT (1),
    [Content] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [PublishedBy] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [Remark] NVARCHAR(250) NOT NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NOT NULL DEFAULT (GETDATE())
);
GO
-- UUID 用於關聯；顯示編號由固定 Id 計算，六碼以上不截斷。
IF COL_LENGTH(N'dbo.AdventureVersions', N'VersionDisplayNo') IS NULL
ALTER TABLE dbo.[AdventureVersions] ADD [VersionDisplayNo] AS (
    N'V' + CASE WHEN [Id] < 1000000
        THEN RIGHT(N'000000' + CONVERT(NVARCHAR(10), [Id]), 6)
        ELSE CONVERT(NVARCHAR(10), [Id]) END
) PERSISTED;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_AdventureVersions_WorldNo_VersionNo' AND object_id=OBJECT_ID(N'dbo.AdventureVersions'))
CREATE UNIQUE INDEX UX_AdventureVersions_WorldNo_VersionNo ON dbo.[AdventureVersions](WorldNo, VersionNo);
GO
IF OBJECT_ID(N'dbo.AdventureSaves', N'U') IS NULL
CREATE TABLE dbo.[AdventureSaves] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [SaveNo] NVARCHAR(50) NOT NULL DEFAULT (N'SAVE_' + REPLACE(CONVERT(NVARCHAR(36), NEWID()), N'-', N'')),
    [EmployeeNo] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [WorldNo] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [SlotIndex] INT NOT NULL DEFAULT (1),
    [VersionNo] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [Revision] INT NOT NULL DEFAULT (1),
    [CharacterSnapshot] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [StateJson] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [IsActive] BIT NOT NULL DEFAULT (1),
    [Remark] NVARCHAR(250) NOT NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NOT NULL DEFAULT (GETDATE())
);
GO
-- UUID 用於關聯；顯示編號由固定 Id 計算，六碼以上不截斷。
IF COL_LENGTH(N'dbo.AdventureSaves', N'SaveDisplayNo') IS NULL
ALTER TABLE dbo.[AdventureSaves] ADD [SaveDisplayNo] AS (
    N'SAVE_' + CASE WHEN [Id] < 1000000
        THEN RIGHT(N'000000' + CONVERT(NVARCHAR(10), [Id]), 6)
        ELSE CONVERT(NVARCHAR(10), [Id]) END
) PERSISTED;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_AdventureSaves_Employee_World_Slot' AND object_id=OBJECT_ID(N'dbo.AdventureSaves'))
CREATE UNIQUE INDEX UX_AdventureSaves_Employee_World_Slot ON dbo.[AdventureSaves](EmployeeNo, WorldNo, SlotIndex);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_AdventureSaves_SaveNo' AND object_id=OBJECT_ID(N'dbo.AdventureSaves'))
CREATE UNIQUE INDEX UX_AdventureSaves_SaveNo ON dbo.[AdventureSaves](SaveNo);
GO
IF OBJECT_ID(N'dbo.AdventureTurns', N'U') IS NULL
CREATE TABLE dbo.[AdventureTurns] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [SaveNo] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [TurnIndex] INT NOT NULL DEFAULT (0),
    [RequestId] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [ExpectedRevision] INT NOT NULL DEFAULT (0),
    [ActionId] NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
    [ActionInput] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [RollResult] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [StateDiff] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [ResponseJson] NVARCHAR(MAX) NOT NULL DEFAULT (SPACE(0)),
    [Remark] NVARCHAR(250) NOT NULL DEFAULT (SPACE(0)),
    [CreateTime] DATETIME2 NOT NULL DEFAULT (GETDATE())
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_AdventureTurns_SaveNo_RequestId' AND object_id=OBJECT_ID(N'dbo.AdventureTurns'))
CREATE UNIQUE INDEX UX_AdventureTurns_SaveNo_RequestId ON dbo.[AdventureTurns](SaveNo, RequestId);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_AdventureDrafts_WorldNo')
ALTER TABLE dbo.[AdventureDrafts] WITH CHECK ADD CONSTRAINT [FK_AdventureDrafts_WorldNo] FOREIGN KEY ([WorldNo]) REFERENCES dbo.[AdventureWorlds] ([WorldNo]) ON DELETE CASCADE;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_AdventureVersions_WorldNo')
ALTER TABLE dbo.[AdventureVersions] WITH CHECK ADD CONSTRAINT [FK_AdventureVersions_WorldNo] FOREIGN KEY ([WorldNo]) REFERENCES dbo.[AdventureWorlds] ([WorldNo]) ON DELETE CASCADE;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_AdventureSaves_WorldNo')
ALTER TABLE dbo.[AdventureSaves] WITH CHECK ADD CONSTRAINT [FK_AdventureSaves_WorldNo] FOREIGN KEY ([WorldNo]) REFERENCES dbo.[AdventureWorlds] ([WorldNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_AdventureSaves_EmployeeNo')
ALTER TABLE dbo.[AdventureSaves] WITH CHECK ADD CONSTRAINT [FK_AdventureSaves_EmployeeNo] FOREIGN KEY ([EmployeeNo]) REFERENCES dbo.[Employees] ([EmployeeNo]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_AdventureTurns_SaveNo')
ALTER TABLE dbo.[AdventureTurns] WITH CHECK ADD CONSTRAINT [FK_AdventureTurns_SaveNo] FOREIGN KEY ([SaveNo]) REFERENCES dbo.[AdventureSaves] ([SaveNo]) ON DELETE CASCADE;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingQuestions_Fingerprint' AND object_id=OBJECT_ID(N'dbo.TrainingQuestions'))
CREATE UNIQUE INDEX UX_TrainingQuestions_Fingerprint ON dbo.TrainingQuestions(SourceFingerprint) WHERE SourceFingerprint IS NOT NULL AND SourceFingerprint<>N'';
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UX_TrainingDocuments_FileName' AND object_id=OBJECT_ID(N'dbo.TrainingDocuments'))
CREATE UNIQUE INDEX UX_TrainingDocuments_FileName ON dbo.TrainingDocuments(FileNameDigest);
GO
IF OBJECT_ID(N'dbo.CK_Employees_Business',N'C') IS NULL
ALTER TABLE dbo.[Employees] WITH CHECK ADD CONSTRAINT [CK_Employees_Business] CHECK (Age IS NULL OR Age BETWEEN 16 AND 100);
GO
IF OBJECT_ID(N'dbo.CK_AttendanceRecords_Business',N'C') IS NULL
ALTER TABLE dbo.[AttendanceRecords] WITH CHECK ADD CONSTRAINT [CK_AttendanceRecords_Business] CHECK (AttendanceAction IN (N'CLOCK_IN',N'CLOCK_OUT'));
GO
IF OBJECT_ID(N'dbo.CK_OperationSubmissions_Business',N'C') IS NULL
ALTER TABLE dbo.[OperationSubmissions] WITH CHECK ADD CONSTRAINT [CK_OperationSubmissions_Business] CHECK (Quantity BETWEEN 0 AND 9999);
GO
IF OBJECT_ID(N'dbo.CK_TrainingQuestions_Business',N'C') IS NULL
ALTER TABLE dbo.[TrainingQuestions] WITH CHECK ADD CONSTRAINT [CK_TrainingQuestions_Business] CHECK (CorrectIndex BETWEEN 0 AND 9);
GO
IF OBJECT_ID(N'dbo.Company_WebSettings',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_WebSettings] AS SELECT [WebSettingNo] AS [id], [ThemeCode] AS [theme], [HeroTitle] AS [hero_title], [HeroSubtitle] AS [hero_subtitle], [Announcement] AS [announcement], [UpdatedBy] AS [updated_by], [UpdatedAt] AS [updated_at] FROM dbo.[WebSettings];');
GO
IF OBJECT_ID(N'dbo.Company_Department',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_Department] AS SELECT [Id] AS [department_id], [DepartmentNo] AS [department_name], [IsActive] AS [is_active], [UpdatedBy] AS [updated_by], [UpdatedAt] AS [updated_at] FROM dbo.[Departments];');
GO
IF OBJECT_ID(N'dbo.Company_Staff',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_Staff] AS SELECT [EmployeeNo] AS [employee_id], [EmployeeName] AS [display_name], [Gender] AS [gender], [Age] AS [age], [DepartmentNo] AS [department], [PositionName] AS [position], [Traits] AS [traits], [Biography] AS [biography], [PhotoFile] AS [photo_file], [IsActive] AS [is_active], [UpdatedBy] AS [updated_by], [UpdatedAt] AS [updated_at] FROM dbo.[Employees];');
GO
IF OBJECT_ID(N'dbo.Company_OperationCategory',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_OperationCategory] AS SELECT [CategoryNo] AS [category_code], [DisplayOrder] AS [display_order] FROM dbo.[OperationCategories];');
GO
IF OBJECT_ID(N'dbo.Company_Attendance',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_Attendance] AS SELECT [Id] AS [attendance_id], [EmployeeNo] AS [employee_id], [AttendanceAction] AS [action], [ClockedAt] AS [clocked_at], [ClockedAtUtc] AS [clocked_at_utc], [WorkDate] AS [work_date], [SourceIp] AS [source_ip] FROM dbo.[AttendanceRecords];');
GO
IF OBJECT_ID(N'dbo.Company_OperationSubmission',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_OperationSubmission] AS SELECT [SheetNo] AS [submission_id], [SheetDate] AS [operation_date], [CampusCode] AS [campus_code], [CategoryNo] AS [category_code], [Quantity] AS [quantity], [SubmissionNote] AS [note], [EmployeeNo] AS [submitted_by], [ReviewStatus] AS [status], [SubmittedAt] AS [submitted_at] FROM dbo.[OperationSubmissions];');
GO
IF OBJECT_ID(N'dbo.Company_OperationActivity',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_OperationActivity] AS SELECT [Id] AS [activity_id], [SheetNo] AS [submission_id], [ActivityAction] AS [action_type], [ActivityMessage] AS [message], [EmployeeNo] AS [actor_employee_id], [ActorRole] AS [actor_role], [ActivityTime] AS [created_at] FROM dbo.[OperationActivities];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingDocument',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingDocument] AS SELECT [DocumentNo] AS [document_id], [FileName] AS [file_name], [DocumentTitle] AS [title], [RoleCategory] AS [role_category], [SourceSize] AS [source_size], [SourceModified] AS [source_modified], [IsActive] AS [is_active], [ImportedAt] AS [imported_at], [SourceKind] AS [source_kind], [ParseStatus] AS [parse_status], [ParseMessage] AS [parse_message] FROM dbo.[TrainingDocuments];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingSection',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingSection] AS SELECT [Id] AS [section_id], [DocumentNo] AS [document_id], [SectionOrder] AS [section_order], [Heading] AS [heading], [SectionContent] AS [content] FROM dbo.[TrainingSections];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingSubject',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingSubject] AS SELECT [SubjectNo] AS [subject_id], [TrainingDomain] AS [domain], [SubjectName] AS [subject_name], [MockQuestionCount] AS [mock_question_count], [MockDurationMinutes] AS [mock_duration_minutes], [MockPassScore] AS [mock_pass_score], [IsActive] AS [is_active] FROM dbo.[TrainingSubjects];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingChapter',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingChapter] AS SELECT [ChapterNo] AS [chapter_id], [SubjectNo] AS [subject_id], [ChapterCode] AS [chapter_code], [ChapterName] AS [chapter_name], [DisplayOrder] AS [display_order], [IsActive] AS [is_active] FROM dbo.[TrainingChapters];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingQuestion',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingQuestion] AS SELECT [QuestionNo] AS [question_id], [DocumentNo] AS [document_id], [CategoryName] AS [category], [QuestionText] AS [question], [OptionsJson] AS [options_json], [CorrectIndex] AS [correct_index], [Explanation] AS [explanation], [QuestionType] AS [question_type], [AnswerJson] AS [answer_json], [Passage] AS [passage], [IsActive] AS [is_active], [TrainingDomain] AS [domain], [SubjectNo] AS [subject_id], [ChapterNo] AS [chapter_id], [ContentJson] AS [content_json], [StructureJson] AS [structure_json], [SourceLocator] AS [source_locator], [SourceQuestionKey] AS [source_question_key], [SourceFingerprint] AS [source_fingerprint], [ParseConfidence] AS [parse_confidence], [ParseWarningsJson] AS [parse_warnings_json], [QuestionStatus] AS [status], [IsAdminLocked] AS [admin_locked], [UpdatedAt] AS [updated_at], [DeletedAt] AS [deleted_at] FROM dbo.[TrainingQuestions];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingAnswer',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingAnswer] AS SELECT [Id] AS [answer_id], [QuestionNo] AS [question_id], [EmployeeNo] AS [employee_id], [AnswerText] AS [answer_text], [ReviewStatus] AS [status], [Feedback] AS [feedback], [SubmittedAt] AS [submitted_at], [ReviewerNo] AS [reviewed_by], [ReviewedAt] AS [reviewed_at] FROM dbo.[TrainingAnswers];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingSession',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingSession] AS SELECT [SessionNo] AS [session_id], [EmployeeNo] AS [employee_id], [SubjectNo] AS [subject_id], [TrainingMode] AS [mode], [SessionStatus] AS [status], [ConfigJson] AS [config_json], [StartedAt] AS [started_at], [ExpiresAt] AS [expires_at], [SubmittedAt] AS [submitted_at], [Score] AS [score] FROM dbo.[TrainingSessions];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingSessionQuestion',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingSessionQuestion] AS SELECT [Id] AS [session_question_id], [SessionNo] AS [session_id], [QuestionNo] AS [question_id], [QuestionOrder] AS [question_order], [SnapshotJson] AS [snapshot_json], [ResponseJson] AS [response_json], [IsFlagged] AS [is_flagged], [IsCorrect] AS [is_correct], [AnsweredAt] AS [answered_at] FROM dbo.[TrainingSessionQuestions];');
GO
IF OBJECT_ID(N'dbo.Company_TrainingWrongQuestion',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_TrainingWrongQuestion] AS SELECT [EmployeeNo] AS [employee_id], [QuestionNo] AS [question_id], [AddedAt] AS [added_at], [RemovedAt] AS [removed_at] FROM dbo.[TrainingWrongQuestions];');
GO
IF OBJECT_ID(N'dbo.Company_ImportState',N'U') IS NULL
EXEC(N'CREATE OR ALTER VIEW dbo.[Company_ImportState] AS SELECT [ImportSourceNo] AS [source_key], [SourceModifiedAt] AS [source_modified], [SourceSize] AS [source_size], [ImportedRows] AS [imported_rows], [ImportedAt] AS [imported_at] FROM dbo.[ImportStates];');
GO

-- 必要識別欄位拒絕空字串；RPG 欄位使用 NOT NULL 與既有預設值。
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_AdventureWorlds_Text')
ALTER TABLE dbo.AdventureWorlds WITH CHECK ADD CONSTRAINT CK_AdventureWorlds_Text CHECK (
    (WorldNo IS NULL OR LEN(LTRIM(RTRIM(WorldNo))) > 0) AND
    (WorldName IS NULL OR LEN(LTRIM(RTRIM(WorldName))) > 0));
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_AdventureSaves_Identity')
ALTER TABLE dbo.AdventureSaves WITH CHECK ADD CONSTRAINT CK_AdventureSaves_Identity CHECK (
    (SaveNo IS NULL OR LEN(LTRIM(RTRIM(SaveNo))) > 0) AND
    (EmployeeNo IS NULL OR LEN(LTRIM(RTRIM(EmployeeNo))) > 0) AND
    (WorldNo IS NULL OR LEN(LTRIM(RTRIM(WorldNo))) > 0) AND
    (VersionNo IS NULL OR LEN(LTRIM(RTRIM(VersionNo))) > 0) AND
    (SlotIndex IS NULL OR SlotIndex BETWEEN 1 AND 3));
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_AdventureSaves_Version')
ALTER TABLE dbo.AdventureSaves WITH CHECK ADD CONSTRAINT FK_AdventureSaves_Version
FOREIGN KEY (WorldNo, VersionNo) REFERENCES dbo.AdventureVersions (WorldNo, VersionNo);
GO

-- 在既有 Company 明確執行；服務啟動不會自動建立或修改 CRM 資料表。
SET XACT_ABORT ON;
GO
IF OBJECT_ID(N'dbo.CustomerInquiries', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CustomerInquiries (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        SheetNo NVARCHAR(50) NOT NULL UNIQUE,
        SheetDate DATE NOT NULL DEFAULT (CONVERT(DATE, DATEADD(HOUR, 8, SYSUTCDATETIME()))),
        RequestId NVARCHAR(50) NOT NULL UNIQUE,
        RequestHash NVARCHAR(250) NOT NULL,
        ContactName NVARCHAR(50) NOT NULL,
        CompanyName NVARCHAR(250) NOT NULL DEFAULT (SPACE(0)),
        Salutation NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
        Phone NVARCHAR(50) NOT NULL,
        Email NVARCHAR(250) NOT NULL,
        SocialPlatform NVARCHAR(50) NOT NULL DEFAULT (SPACE(0)),
        SocialAccount NVARCHAR(250) NOT NULL DEFAULT (SPACE(0)),
        ContactPeriod NVARCHAR(50) NOT NULL,
        Region NVARCHAR(50) NOT NULL,
        Topic NVARCHAR(50) NOT NULL,
        InquiryText NVARCHAR(MAX) NOT NULL,
        ConsentVersion NVARCHAR(50) NOT NULL,
        Remark NVARCHAR(250) NOT NULL DEFAULT (SPACE(0)),
        CreateTime DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
    );
    CREATE INDEX IX_CustomerInquiries_Topic ON dbo.CustomerInquiries (Topic, CreateTime DESC);
END;
GO

-- 公告與商品維護：公告、分類、商品各自維護主檔，商品只以分類編號關聯。
-- 此區段須明確執行；一般服務啟動不會修改既有結構。
IF OBJECT_ID(N'dbo.Announcements', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Announcements (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        AnnouncementNo NVARCHAR(50) NULL DEFAULT (SPACE(0)) CONSTRAINT UQ_Announcements_AnnouncementNo UNIQUE,
        AnnouncementTitle NVARCHAR(250) NULL DEFAULT (SPACE(0)),
        AnnouncementText NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
        IsActive BIT NULL DEFAULT (0),
        Remark NVARCHAR(250) NULL DEFAULT (SPACE(0)),
        CreateTime DATETIME2 NULL DEFAULT (GETDATE())
    );
    ALTER TABLE dbo.Announcements ADD CONSTRAINT CK_Announcements_AnnouncementNo
        CHECK (AnnouncementNo IS NULL OR LEN(LTRIM(RTRIM(AnnouncementNo))) > 0);
END;
GO
IF OBJECT_ID(N'dbo.ProductCategories', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ProductCategories (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        CategoryNo NVARCHAR(50) NULL DEFAULT (SPACE(0)) CONSTRAINT UQ_ProductCategories_CategoryNo UNIQUE,
        CategoryTitle NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        IsActive BIT NULL DEFAULT (0),
        Remark NVARCHAR(250) NULL DEFAULT (SPACE(0)),
        CreateTime DATETIME2 NULL DEFAULT (GETDATE())
    );
    ALTER TABLE dbo.ProductCategories ADD CONSTRAINT CK_ProductCategories_CategoryNo
        CHECK (CategoryNo IS NULL OR LEN(LTRIM(RTRIM(CategoryNo))) > 0);
END;
GO
IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Products (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        ProductNo NVARCHAR(50) NULL DEFAULT (SPACE(0)) CONSTRAINT UQ_Products_ProductNo UNIQUE,
        ProductTitle NVARCHAR(250) NULL DEFAULT (SPACE(0)),
        ProductText NVARCHAR(MAX) NULL DEFAULT (SPACE(0)),
        CategoryNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        UnitPrice DECIMAL(18,4) NULL DEFAULT (0),
        ImageFile NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        IsActive BIT NULL DEFAULT (0),
        Remark NVARCHAR(250) NULL DEFAULT (SPACE(0)),
        CreateTime DATETIME2 NULL DEFAULT (GETDATE())
    );
    ALTER TABLE dbo.Products ADD CONSTRAINT FK_Products_CategoryNo
        FOREIGN KEY (CategoryNo) REFERENCES dbo.ProductCategories (CategoryNo)
        ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE dbo.Products ADD CONSTRAINT CK_Products_ProductNo
        CHECK (ProductNo IS NULL OR LEN(LTRIM(RTRIM(ProductNo))) > 0);
    ALTER TABLE dbo.Products ADD CONSTRAINT CK_Products_UnitPrice CHECK (UnitPrice >= 0);
    CREATE INDEX IX_Products_CategoryNo ON dbo.Products (CategoryNo);
END;
GO

-- 作廢與封存狀態分表保存，不改動既有表的欄位順序或推定舊資料作者。
IF OBJECT_ID(N'dbo.OperationStates', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.OperationStates (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        OperationSubmissionId INT NULL DEFAULT (0) CONSTRAINT UQ_OperationStates_OperationSubmissionId UNIQUE,
        IsVoid BIT NULL DEFAULT (0),
        VoidedByNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        VoidedAt DATETIME2 NULL,
        IsArchived BIT NULL DEFAULT (0),
        ArchivedByNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        ArchivedAt DATETIME2 NULL,
        Remark NVARCHAR(250) NULL DEFAULT (SPACE(0)),
        CreateTime DATETIME2 NULL DEFAULT (GETDATE()),
        CONSTRAINT CK_OperationStates_Archive CHECK (IsArchived=0 OR IsVoid=1)
    );
    ALTER TABLE dbo.OperationStates ADD CONSTRAINT FK_OperationStates_OperationSubmissionId FOREIGN KEY (OperationSubmissionId) REFERENCES dbo.OperationSubmissions (Id);
    ALTER TABLE dbo.OperationStates ADD CONSTRAINT FK_OperationStates_VoidedByNo FOREIGN KEY (VoidedByNo) REFERENCES dbo.Employees (EmployeeNo);
    ALTER TABLE dbo.OperationStates ADD CONSTRAINT FK_OperationStates_ArchivedByNo FOREIGN KEY (ArchivedByNo) REFERENCES dbo.Employees (EmployeeNo);
END;
GO
IF OBJECT_ID(N'dbo.AnnouncementStates', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AnnouncementStates (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        AnnouncementNo NVARCHAR(50) NULL DEFAULT (SPACE(0)) CONSTRAINT UQ_AnnouncementStates_AnnouncementNo UNIQUE,
        CreatedByNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        IsVoid BIT NULL DEFAULT (0),
        VoidedByNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        VoidedAt DATETIME2 NULL,
        IsArchived BIT NULL DEFAULT (0),
        ArchivedByNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        ArchivedAt DATETIME2 NULL,
        Remark NVARCHAR(250) NULL DEFAULT (SPACE(0)),
        CreateTime DATETIME2 NULL DEFAULT (GETDATE()),
        CONSTRAINT CK_AnnouncementStates_Archive CHECK (IsArchived=0 OR IsVoid=1)
    );
    ALTER TABLE dbo.AnnouncementStates ADD CONSTRAINT FK_AnnouncementStates_AnnouncementNo FOREIGN KEY (AnnouncementNo) REFERENCES dbo.Announcements (AnnouncementNo);
    ALTER TABLE dbo.AnnouncementStates ADD CONSTRAINT FK_AnnouncementStates_CreatedByNo FOREIGN KEY (CreatedByNo) REFERENCES dbo.Employees (EmployeeNo);
    ALTER TABLE dbo.AnnouncementStates ADD CONSTRAINT FK_AnnouncementStates_VoidedByNo FOREIGN KEY (VoidedByNo) REFERENCES dbo.Employees (EmployeeNo);
    ALTER TABLE dbo.AnnouncementStates ADD CONSTRAINT FK_AnnouncementStates_ArchivedByNo FOREIGN KEY (ArchivedByNo) REFERENCES dbo.Employees (EmployeeNo);
END;
GO
IF OBJECT_ID(N'dbo.InquiryStates', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.InquiryStates (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        CustomerInquiryId INT NULL DEFAULT (0) CONSTRAINT UQ_InquiryStates_CustomerInquiryId UNIQUE,
        CreatedByNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        IsVoid BIT NULL DEFAULT (0),
        VoidedByNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        VoidedAt DATETIME2 NULL,
        IsArchived BIT NULL DEFAULT (0),
        ArchivedByNo NVARCHAR(50) NULL DEFAULT (SPACE(0)),
        ArchivedAt DATETIME2 NULL,
        Remark NVARCHAR(250) NULL DEFAULT (SPACE(0)),
        CreateTime DATETIME2 NULL DEFAULT (GETDATE()),
        CONSTRAINT CK_InquiryStates_Archive CHECK (IsArchived=0 OR IsVoid=1)
    );
    ALTER TABLE dbo.InquiryStates ADD CONSTRAINT FK_InquiryStates_CustomerInquiryId FOREIGN KEY (CustomerInquiryId) REFERENCES dbo.CustomerInquiries (Id);
    ALTER TABLE dbo.InquiryStates ADD CONSTRAINT FK_InquiryStates_CreatedByNo FOREIGN KEY (CreatedByNo) REFERENCES dbo.Employees (EmployeeNo);
    ALTER TABLE dbo.InquiryStates ADD CONSTRAINT FK_InquiryStates_VoidedByNo FOREIGN KEY (VoidedByNo) REFERENCES dbo.Employees (EmployeeNo);
    ALTER TABLE dbo.InquiryStates ADD CONSTRAINT FK_InquiryStates_ArchivedByNo FOREIGN KEY (ArchivedByNo) REFERENCES dbo.Employees (EmployeeNo);
END;
GO
