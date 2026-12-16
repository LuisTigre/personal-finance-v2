package com.tigtech.persfinance.catalog.infrastructure;

import com.tigtech.persfinance.catalog.domain.PlatformSetting;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlatformSettingRepository extends JpaRepository<PlatformSetting, String> {
}
