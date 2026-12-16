CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  password TEXT NOT NULL,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('Deposit', 'Withdrawal')),
  plan TEXT,
  amount NUMERIC NOT NULL,
  details TEXT NOT NULL,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE admin_settings (
  id INT PRIMARY KEY DEFAULT 1,
  bank_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  ifsc TEXT NOT NULL,
  upi TEXT NOT NULL
);

INSERT INTO admin_settings (id, bank_name, account_name, account_number, ifsc, upi)
VALUES (1, 'HDFC Bank', 'InvestPro Solutions', '50200012345678', 'HDFC0001234', 'invest@okhdfc');

INSERT INTO users (id, name, password, status)
VALUES ('cust1', 'Ravi Kumar', '123', 'Approved');
