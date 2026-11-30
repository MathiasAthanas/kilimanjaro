-- Bank accounts are standalone subledgers for parent invoice collections.
-- Keep legacy posting groups readable for existing records, but new accounts do not require one.
ALTER TABLE finance."BankAccount" ALTER COLUMN "postingGroupId" DROP NOT NULL;
