include $(TOPDIR)/rules.mk

PKG_NAME:=mii-muxctl
PKG_RELEASE:=3
PKG_LICENSE:=GPL-2.0-only

include $(INCLUDE_DIR)/package.mk

define Package/mii-muxctl
  SECTION:=net
  CATEGORY:=Network
  TITLE:=Inspect and command experimental MII mux selectors
endef

define Build/Compile
endef

define Package/mii-muxctl/install
	$(INSTALL_DIR) $(1)/usr/sbin
	$(INSTALL_BIN) ./files/mii-muxctl $(1)/usr/sbin/
endef

$(eval $(call BuildPackage,mii-muxctl))
