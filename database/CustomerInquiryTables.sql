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
